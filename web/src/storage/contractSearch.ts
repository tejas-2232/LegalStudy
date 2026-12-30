import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const contractQueryLimit = 160;
export class ContractSearchError extends Error {}

const actPdf =
  "https://cdn.jsdelivr.net/gh/Hero0p/CourtClerk@3b280be33d03b4ee49c6ed1f01c1cddb3ddf70e2/docs/civil/indian-contract-act-1872.pdf";

const passageSchema = z
  .object({
    reference: z.string().regex(/^[0-9]+(?:\([a-z0-9]+\))*$/),
    heading: z.string(),
    excerpt: z.string(),
    pdf_page: z.number().int().min(10).max(32),
    source_url: z.string(),
  })
  .refine(
    (row) => row.source_url === `${actPdf}#page=${row.pdf_page}`,
    "The citation does not match the pinned PDF and page.",
  );

const resultSchema = z.array(passageSchema).max(8);
export type ContractPassage = z.infer<typeof passageSchema>;

export async function searchContractAct(
  client: SupabaseClient,
  query: string,
  signal: AbortSignal,
) {
  const { data, error, status } = await client
    .rpc("lawloop_search_contract_act", { search_text: query })
    .abortSignal(signal);

  if (error?.code === "PGRST202")
    throw new ContractSearchError(
      "Contract Act search is still being set up for this site.",
    );
  if (status === 401 || status === 403)
    throw new ContractSearchError("Sign in again to search the Contract Act.");
  if (error)
    throw new ContractSearchError(
      "Could not search the Contract Act. Check your connection and try again.",
    );

  const result = resultSchema.safeParse(data);
  if (!result.success)
    throw new ContractSearchError(
      "The search citations could not be loaded. Try again.",
    );
  return result.data;
}
