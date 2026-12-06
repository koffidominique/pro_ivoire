package telegram

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// queryExecutor allows the same conversation code to use a transaction.
type queryExecutor interface {
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}

type Handler struct {
	pool        *pgxpool.Pool
	db          queryExecutor
	token       string
	secret      string
	adminChatID string
	appURL      string
	client      *http.Client
}

func NewHandler(db *pgxpool.Pool, token, secret, adminChatID, appURL string) *Handler {
	return &Handler{pool: db, db: db, token: token, secret: secret, adminChatID: adminChatID, appURL: strings.TrimRight(appURL, "/"), client: &http.Client{Timeout: 8 * time.Second}}
}

type update struct {
	UpdateID int64     `json:"update_id"`
	Message  *message  `json:"message"`
	Callback *callback `json:"callback_query"`
}
type message struct {
	MessageID int64 `json:"message_id"`
	Chat      struct {
		ID   int64  `json:"id"`
		Type string `json:"type"`
	} `json:"chat"`
	From struct {
		ID        int64  `json:"id"`
		FirstName string `json:"first_name"`
		Username  string `json:"username"`
	} `json:"from"`
	Text     string `json:"text"`
	Location *struct {
		Latitude  float64 `json:"latitude"`
		Longitude float64 `json:"longitude"`
	} `json:"location"`
}
type callback struct {
	ID      string   `json:"id"`
	Data    string   `json:"data"`
	Message *message `json:"message"`
	From    struct {
		ID int64 `json:"id"`
	} `json:"from"`
}
type button struct {
	Text string `json:"text"`
	Data string `json:"callback_data,omitempty"`
	URL  string `json:"url,omitempty"`
}
type replyMarkup struct {
	InlineKeyboard [][]button         `json:"inline_keyboard,omitempty"`
	Keyboard       [][]map[string]any `json:"keyboard,omitempty"`
	Resize         bool               `json:"resize_keyboard,omitempty"`
	OneTime        bool               `json:"one_time_keyboard,omitempty"`
}

func (h *Handler) Webhook(w http.ResponseWriter, r *http.Request) {
	if h.token == "" || h.secret == "" || h.pool == nil {
		http.Error(w, "Telegram webhook not configured", http.StatusServiceUnavailable)
		return
	}
	if !validWebhookSecret(h.secret, r.Header.Get("X-Telegram-Bot-Api-Secret-Token")) {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	var u update
	if err := decodeWebhook(w, r, &u); err != nil {
		http.Error(w, "invalid update", http.StatusBadRequest)
		return
	}

	// The claim, conversation and lead writes share one transaction. A crash or
	// handler error rolls them all back; a per-chat lock prevents concurrent
	// updates from advancing the same conversation out of order.
	tx, err := h.pool.Begin(r.Context())
	if err != nil {
		http.Error(w, "database unavailable", http.StatusServiceUnavailable)
		return
	}
	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		_ = tx.Rollback(ctx)
	}()
	var chatID int64
	if u.Message != nil {
		chatID = u.Message.Chat.ID
	}
	if u.Callback != nil && u.Callback.Message != nil {
		chatID = u.Callback.Message.Chat.ID
	}
	if chatID != 0 {
		var acquired bool
		if err := tx.QueryRow(r.Context(), `SELECT pg_try_advisory_xact_lock(hashtextextended('telegram-chat:' || $1::text, 0))`, chatID).Scan(&acquired); err != nil || !acquired {
			http.Error(w, "conversation busy", http.StatusServiceUnavailable)
			return
		}
	}
	tag, err := tx.Exec(r.Context(), `INSERT INTO public.telegram_updates(update_id, processing) VALUES($1, true) ON CONFLICT DO NOTHING`, u.UpdateID)
	if err != nil {
		http.Error(w, "database unavailable", http.StatusServiceUnavailable)
		return
	}
	if tag.RowsAffected() == 0 {
		var processing bool
		if err := tx.QueryRow(r.Context(), `SELECT processing FROM public.telegram_updates WHERE update_id=$1`, u.UpdateID).Scan(&processing); err != nil || processing {
			http.Error(w, "update still processing", http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusOK)
		return
	}
	work := *h
	work.db = tx
	if err := work.handleUpdate(r.Context(), u); err != nil {
		http.Error(w, "update processing failed", http.StatusInternalServerError)
		return
	}
	if _, err := tx.Exec(r.Context(), `UPDATE public.telegram_updates SET processing=false, processed_at=now() WHERE update_id=$1`, u.UpdateID); err != nil {
		http.Error(w, "update finalization failed", http.StatusServiceUnavailable)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		http.Error(w, "update finalization failed", http.StatusServiceUnavailable)
		return
	}
	w.WriteHeader(http.StatusOK)
}

func (h *Handler) handleUpdate(ctx context.Context, u update) error {
	if u.Callback != nil {
		if u.Callback.Message == nil || u.Callback.Message.Chat.Type != "private" || u.Callback.From.ID == 0 || u.Callback.Message.Chat.ID != u.Callback.From.ID || u.Callback.ID == "" {
			return nil
		}
		_ = h.call(ctx, "answerCallbackQuery", map[string]any{"callback_query_id": u.Callback.ID})
		return h.handleAction(ctx, u.Callback.Message.Chat.ID, u.Callback.From.ID, u.Callback.Data, u.Callback.Message.From.FirstName, u.Callback.Message.From.Username)
	}
	if u.Message == nil {
		return nil
	}
	m := u.Message
	// Never collect client information in a group or channel.
	if m.Chat.Type != "private" || m.Chat.ID == 0 || m.From.ID == 0 || m.Chat.ID != m.From.ID {
		return nil
	}
	command := strings.Fields(m.Text)
	if len(command) > 0 {
		switch strings.SplitN(command[0], "@", 2)[0] {
		case "/start", "/menu", "/cancel":
			return h.resetMenu(ctx, m.Chat.ID, m.From.ID, m.From.FirstName)
		case "/help":
			return h.send(ctx, m.Chat.ID, "IvoirePro vous aide à préparer une demande de service. Utilisez /menu pour revenir à l'accueil ou /cancel pour annuler. L'assistance par Telegram n'est pas encore disponible.")
		}
	}
	var state string
	var categoryID *string
	var description *string
	err := h.db.QueryRow(ctx, `SELECT state, category_id::text, description FROM public.telegram_conversations WHERE chat_id=$1`, m.Chat.ID).Scan(&state, &categoryID, &description)
	if err == pgx.ErrNoRows {
		return h.sendMenu(ctx, m.Chat.ID, m.From.FirstName)
	}
	if err != nil {
		return err
	}

	switch state {
	case "WAIT_DESCRIPTION":
		text := strings.TrimSpace(m.Text)
		if !validDescription(text) {
			return h.send(ctx, m.Chat.ID, "Décrivez votre besoin en 8 à 1 000 caractères, s’il vous plaît.")
		}
		_, err = h.db.Exec(ctx, `UPDATE public.telegram_conversations SET description=$2, state='WAIT_LOCATION', updated_at=now() WHERE chat_id=$1`, m.Chat.ID, text)
		if err != nil {
			return err
		}
		return h.askLocation(ctx, m.Chat.ID)
	case "WAIT_LOCATION":
		if m.Location == nil {
			return h.send(ctx, m.Chat.ID, "Pour trouver un professionnel proche, utilisez le bouton « Partager ma position » ci-dessous.")
		}
		if !validLocation(m.Location.Latitude, m.Location.Longitude) {
			return h.send(ctx, m.Chat.ID, "Cette position est invalide. Veuillez partager à nouveau votre position.")
		}
		if categoryID == nil || description == nil {
			return h.sendMenu(ctx, m.Chat.ID, m.From.FirstName)
		}
		return h.createLead(ctx, u.UpdateID, m, *categoryID, *description, m.Location.Latitude, m.Location.Longitude)
	default:
		if strings.TrimSpace(m.Text) != "" {
			return h.sendMenu(ctx, m.Chat.ID, m.From.FirstName)
		}
	}
	return nil
}

func (h *Handler) handleAction(ctx context.Context, chatID, userID int64, action, firstName, username string) error {
	switch {
	case action == "menu":
		return h.resetMenu(ctx, chatID, userID, firstName)
	case action == "find_pro":
		return h.send(ctx, chatID, "La recherche de professionnels est momentanément indisponible. Vous pouvez préparer une demande préliminaire ou ouvrir IvoirePro.")
	case action == "new_request":
		_, err := h.db.Exec(ctx, `INSERT INTO public.telegram_conversations(chat_id, telegram_user_id, state) VALUES($1,$2,'WAIT_CATEGORY') ON CONFLICT(chat_id) DO UPDATE SET telegram_user_id=EXCLUDED.telegram_user_id,state='WAIT_CATEGORY',category_id=NULL,description=NULL,updated_at=now()`, chatID, userID)
		if err != nil {
			return err
		}
		return h.showCategories(ctx, chatID)
	case strings.HasPrefix(action, "cat:"):
		id := strings.TrimPrefix(action, "cat:")
		if _, err := uuid.Parse(id); err != nil {
			return h.sendMenu(ctx, chatID, firstName)
		}
		var exists bool
		if err := h.db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM public.service_categories WHERE id=$1 AND is_active=true)`, id).Scan(&exists); err != nil {
			return err
		}
		if !exists {
			return h.send(ctx, chatID, "Cette catégorie n'est plus disponible. Choisissez-en une autre.")
		}
		tag, err := h.db.Exec(ctx, `UPDATE public.telegram_conversations SET category_id=$2,state='WAIT_DESCRIPTION',updated_at=now() WHERE chat_id=$1 AND telegram_user_id=$3 AND state='WAIT_CATEGORY'`, chatID, id, userID)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return h.send(ctx, chatID, "Cette sélection a expiré. Utilisez /menu pour recommencer.")
		}
		return h.send(ctx, chatID, "Décrivez votre besoin en quelques phrases. Exemple : « Mon robinet fuit dans la cuisine ».")
	case action == "help":
		return h.send(ctx, chatID, "IvoirePro vous aide à trouver des artisans et techniciens vérifiés en Côte d’Ivoire. Vous pouvez préparer une demande préliminaire. L’assistance via Telegram n’est pas encore disponible.")
	case action == "open_app":
		if h.appURL == "" {
			return h.send(ctx, chatID, "L'espace IvoirePro sera bientôt disponible ici.")
		}
		return h.sendWithMarkup(ctx, chatID, "Retrouvez tous les services IvoirePro sur notre plateforme.", replyMarkup{InlineKeyboard: [][]button{{{Text: "Ouvrir IvoirePro", URL: h.appURL}}}})
	default:
		return h.sendMenu(ctx, chatID, firstName)
	}
}

func (h *Handler) resetMenu(ctx context.Context, chatID, userID int64, firstName string) error {
	_, err := h.db.Exec(ctx, `INSERT INTO public.telegram_conversations(chat_id,telegram_user_id,state) VALUES($1,$2,'IDLE') ON CONFLICT(chat_id) DO UPDATE SET telegram_user_id=EXCLUDED.telegram_user_id,state='IDLE',category_id=NULL,description=NULL,updated_at=now()`, chatID, userID)
	if err != nil {
		return err
	}
	return h.sendMenu(ctx, chatID, firstName)
}

func (h *Handler) sendMenu(ctx context.Context, chatID int64, firstName string) error {
	name := strings.TrimSpace(firstName)
	if name == "" {
		name = "cher client"
	}
	markup := replyMarkup{InlineKeyboard: [][]button{
		{{Text: "🔎 Trouver un professionnel", Data: "find_pro"}},
		{{Text: "🛠️ Faire une demande", Data: "new_request"}},
		{{Text: "🌐 Ouvrir IvoirePro", Data: "open_app"}},
		{{Text: "❓ Aide", Data: "help"}},
	}}
	return h.sendWithMarkup(ctx, chatID, "Bonjour "+name+" 👋\nBienvenue sur IvoirePro Services.\n\nJe peux vous aider à trouver un artisan ou à préparer une demande d’intervention. Que souhaitez-vous faire ?", markup)
}

func (h *Handler) showCategories(ctx context.Context, chatID int64) error {
	rows, err := h.db.Query(ctx, `SELECT id, name FROM public.service_categories WHERE is_active=true ORDER BY display_order, name LIMIT 30`)
	if err != nil {
		return err
	}
	defer rows.Close()
	keyboard := make([][]button, 0)
	for rows.Next() {
		var id uuid.UUID
		var name string
		if err := rows.Scan(&id, &name); err != nil {
			return err
		}
		keyboard = append(keyboard, []button{{Text: name, Data: "cat:" + id.String()}})
	}
	if err := rows.Err(); err != nil {
		return err
	}
	if len(keyboard) == 0 {
		return h.send(ctx, chatID, "Aucun métier n'est actuellement disponible. Réessayez plus tard.")
	}
	return h.sendWithMarkup(ctx, chatID, "Quel type de service recherchez-vous ?", replyMarkup{InlineKeyboard: keyboard})
}

func (h *Handler) askLocation(ctx context.Context, chatID int64) error {
	markup := replyMarkup{Keyboard: [][]map[string]any{{{"text": "📍 Partager ma position", "request_location": true}}}, Resize: true, OneTime: true}
	return h.sendWithMarkup(ctx, chatID, "Merci. Pour identifier les professionnels proches de vous, partagez votre position depuis Abidjan ou votre ville.", markup)
}

func (h *Handler) createLead(ctx context.Context, updateID int64, m *message, categoryID, description string, lat, lng float64) error {
	var ref string
	if err := h.db.QueryRow(ctx, `INSERT INTO public.telegram_leads(reference_code,telegram_update_id,telegram_user_id,chat_id,first_name,username,category_id,description,location_point,status) VALUES('TGL-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),$1,$2,$3,$4,NULLIF($5,''),$6,$7,ST_SetSRID(ST_MakePoint($8,$9),4326)::geography,'NEW') ON CONFLICT(telegram_update_id) DO UPDATE SET telegram_update_id=EXCLUDED.telegram_update_id RETURNING reference_code`, updateID, m.From.ID, m.Chat.ID, m.From.FirstName, m.From.Username, categoryID, description, lng, lat).Scan(&ref); err != nil {
		return err
	}
	if _, err := h.db.Exec(ctx, `UPDATE public.telegram_conversations SET state='IDLE',category_id=NULL,description=NULL,updated_at=now() WHERE chat_id=$1`, m.Chat.ID); err != nil {
		return err
	}
	// Search and administrator delivery are deliberately disabled until the SQL
	// contract is reconciled and notifications can be delivered reliably.
	text := "Votre demande préliminaire a bien été enregistrée.\nRéférence : " + ref + "\nLa recherche de professionnels est momentanément indisponible."

	text += "\n\nPour créer et suivre une intervention officielle, ouvrez votre espace IvoirePro et connectez-vous."
	if h.appURL != "" {
		return h.sendWithMarkup(ctx, m.Chat.ID, text, replyMarkup{InlineKeyboard: [][]button{{{Text: "Ouvrir mon espace IvoirePro", URL: h.appURL}}}})
	}
	return h.send(ctx, m.Chat.ID, text)
}

func (h *Handler) nearbyProfessionals(ctx context.Context, categoryID string, lat, lng float64) ([]string, error) {
	query := `SELECT business_name, distance_km, rating_avg, reviews_count, is_available_now, is_demo_data
		FROM public.search_professionals_nearby($1,$2,15,$3,NULL,true,0)
		WHERE is_demo_data=false ORDER BY distance_km ASC LIMIT 5`
	rows, err := h.db.Query(ctx, query, lat, lng, categoryID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := make([]string, 0, 5)
	for rows.Next() {
		var name string
		var distance, rating float64
		var reviews int
		var available, demo bool
		if err := rows.Scan(&name, &distance, &rating, &reviews, &available, &demo); err != nil {
			return nil, err
		}
		items = append(items, fmt.Sprintf("• %s — %.1f km — %.1f/5 (%d avis)", name, distance, rating, reviews))
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()
	if len(items) > 0 {
		return items, nil
	}

	// No professional is marked available now: show approved nearby professionals without promising availability.
	rows, err = h.db.Query(ctx, `SELECT business_name, distance_km, rating_avg, reviews_count, is_available_now, is_demo_data
		FROM public.search_professionals_nearby($1,$2,15,$3,NULL,false,0)
		WHERE is_demo_data=false ORDER BY distance_km ASC LIMIT 5`, lat, lng, categoryID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var name string
		var distance, rating float64
		var reviews int
		var available, demo bool
		if err := rows.Scan(&name, &distance, &rating, &reviews, &available, &demo); err != nil {
			return nil, err
		}
		status := "disponibilité à confirmer"
		if available {
			status = "indiqué disponible"
		}
		items = append(items, fmt.Sprintf("• %s — %.1f km — %.1f/5 (%d avis, %s)", name, distance, rating, reviews, status))
	}
	return items, rows.Err()
}

func (h *Handler) notifyAdmin(ctx context.Context, text string) error {
	if h.adminChatID == "" {
		return nil
	}
	id, err := strconv.ParseInt(h.adminChatID, 10, 64)
	if err != nil {
		return err
	}
	return h.send(ctx, id, text)
}
func (h *Handler) send(ctx context.Context, chatID int64, text string) error {
	return h.sendWithMarkup(ctx, chatID, text, replyMarkup{})
}
func (h *Handler) sendWithMarkup(ctx context.Context, chatID int64, text string, markup replyMarkup) error {
	err := h.call(ctx, "sendMessage", map[string]any{"chat_id": chatID, "text": text, "reply_markup": markup})
	return err
}
func (h *Handler) call(ctx context.Context, method string, payload any) error {
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.telegram.org/bot"+h.token+"/"+method, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("telegram api %s request could not be created", method)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := h.client.Do(req)
	if err != nil {
		return fmt.Errorf("telegram api %s request failed", method)
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("telegram api %s returned %s", method, resp.Status)
	}
	var result struct {
		OK          bool   `json:"ok"`
		Description string `json:"description"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return err
	}
	if !result.OK {
		return fmt.Errorf("telegram api %s rejected the request", method)
	}
	return nil
}

// RegisterWebhook is intentionally not exposed as a public route. Run it from a trusted deployment task.
func RegisterWebhook(ctx context.Context, token, publicURL, secret string) error {
	if token == "" || publicURL == "" || secret == "" {
		return fmt.Errorf("telegram token, public URL and webhook secret are required")
	}
	payload, _ := json.Marshal(map[string]any{"url": strings.TrimRight(publicURL, "/") + "/api/v1/telegram/webhook", "secret_token": secret, "allowed_updates": []string{"message", "callback_query"}, "drop_pending_updates": false})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.telegram.org/bot"+token+"/setWebhook", bytes.NewReader(payload))
	if err != nil {
		return fmt.Errorf("setWebhook request could not be created")
	}
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("setWebhook request failed")
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("setWebhook returned HTTP %d", resp.StatusCode)
	}
	var result struct {
		OK          bool   `json:"ok"`
		Description string `json:"description"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return err
	}
	if !result.OK {
		return fmt.Errorf("setWebhook rejected the request")
	}
	return nil
}
