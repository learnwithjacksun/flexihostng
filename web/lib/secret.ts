/** Last 4 characters of a secret, shown in the admin UI as "••••1234". */
export const hintOf = (secret: string) => secret.trim().slice(-4);
