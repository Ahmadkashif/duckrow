import { z } from "zod";
import { addPeople, readPeople } from "@/product/center";
import { StaffShape } from "@/product/shapes";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ staff: readPeople(ws) }));
export const POST = api(async ({ ws, body }) => ({ staff: addPeople(ws, (await body(z.object({ staff: z.array(StaffShape).min(1, "Add at least one person").max(100) }))).staff) }));
