import { create } from "zustand";

type Step = "email" | "otp" | "phone";

type AuthStore = {
  open: boolean;
  step: Step;
  email: string;
  /** Runs after sign-in (and phone step) completes, to resume an interrupted action. */
  onSuccess?: () => void;
  openModal: (onSuccess?: () => void) => void;
  /** Open straight on the phone step (already signed in, phone missing). */
  openPhone: (onSuccess?: () => void) => void;
  closeModal: () => void;
  goToOtp: (email: string) => void;
  goToPhone: () => void;
  backToEmail: () => void;
  finish: () => void;
};

export const useAuthStore = create<AuthStore>((set, get) => ({
  open: false,
  step: "email",
  email: "",
  onSuccess: undefined,
  openModal: (onSuccess) => set({ open: true, step: "email", onSuccess }),
  openPhone: (onSuccess) => set({ open: true, step: "phone", onSuccess }),
  closeModal: () => set({ open: false, onSuccess: undefined }),
  goToOtp: (email) => set({ step: "otp", email }),
  goToPhone: () => set({ step: "phone" }),
  backToEmail: () => set({ step: "email" }),
  finish: () => {
    const cb = get().onSuccess;
    set({ open: false, onSuccess: undefined });
    cb?.();
  },
}));
