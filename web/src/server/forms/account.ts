import { z } from "zod";

/**
 * Account deletion is irreversible, so the request must echo the exact word
 * the UI asks for. The server never trusts the button alone.
 */
export const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE", {
    message: 'Type "DELETE" to confirm account deletion',
  }),
});

export type DeleteAccountValues = z.infer<typeof deleteAccountSchema>;
