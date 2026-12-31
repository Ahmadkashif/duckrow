import { readCenter, saveCenter } from "@/product/center";
import { CenterShape } from "@/product/shapes";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ center: readCenter(ws) }));
export const PUT = api(async ({ ws, body }) => { saveCenter(ws, await body(CenterShape)); });
