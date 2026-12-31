import { changePerson, removePerson } from "@/product/center";
import { StaffShape } from "@/product/shapes";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  ws.data.get("staff", params.id, "That person");
  return { person: changePerson(ws, params.id, await body(StaffShape)) };
});
export const DELETE = api(({ ws, params }) => removePerson(ws, params.id));
