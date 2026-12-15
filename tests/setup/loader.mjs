// Node module hooks for the unit tests (run with Node's built-in TypeScript
// type stripping):
//   - "@/..." resolves to src/... (adds the .ts extension)
//   - the Supabase client and "sonner" are replaced by in-memory mocks
import { register } from "node:module";

register("./resolve.mjs", import.meta.url);
