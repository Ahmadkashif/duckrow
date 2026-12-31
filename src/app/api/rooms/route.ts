import { addRoom, readRooms } from "@/product/center";
import { RoomShape } from "@/product/shapes";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ rooms: readRooms(ws) }));
export const POST = api(async ({ ws, body }) => ({ room: addRoom(ws, await body(RoomShape)) }));
