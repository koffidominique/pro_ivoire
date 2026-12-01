import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ci.ivoirepro.professional',
  appName: 'IvoirePro Artisan',
  webDir: '../../dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    BackgroundGeolocation: {
      notificationTitle: 'IvoirePro — Suivi d''intervention actif',
      notificationText: 'Votre position est transmise au client pour votre trajet en cours.',
    },
  },
};

export default config;
