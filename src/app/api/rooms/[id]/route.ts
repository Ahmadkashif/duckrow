import { z } from "zod";
import { changeRoom, readRooms, removeRoom } from "@/product/center";
import { RoomShape } from "@/product/shapes";
import { api } from "@/server/api";
import { notFound } from "@/server/errors";

/** Fields that are left out stay as they are. */
export const PATCH = api(async ({ ws, params, body }) => {
  const old = readRooms(ws).find((r) => r.id === params.id);
  if (!old) throw notFound("That room");
  return { room: changeRoom(ws, params.id, RoomShape.parse({ ...old, ...await body(z.looseObject({})) })) };
});
export const DELETE = api(({ ws, params }) => removeRoom(ws, params.id));
