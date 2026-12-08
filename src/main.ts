import { glo } from "./globals.js"; 
import { Space } from "./models/Space.js";  
import { View } from "./view/View.js";
import { Controller } from "./controller/Controller.js";
import { getInfoParams} from "./controller/params.js";

 
const ps = getInfoParams();
const space = new Space(ps.h, ps.w);

ps.h = ps.w = undefined;
Object.assign(glo, ps);

const view = new View(space);
export const controller = new Controller(space, view);
export const KEY_PREFIX = "mech2d.";;

view.draw();
