export {};

declare global {
  interface Window {
    gm_authFailure?: () => void;
    ivoireproConsole?: {
      open: () => void;
      authorize: (email: string, secret: string) => boolean;
      lock: () => void;
    };
  }
}
