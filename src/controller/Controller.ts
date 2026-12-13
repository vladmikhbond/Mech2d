import { glo, doc } from "../globals.js";
import { Ball } from "../models/Ball.js";
import { Line } from "../models/Line.js";
import { Link } from "../models/Link.js";
import { Geometry as G, Point } from "../models/Geometry.js";
import { Space, TimeMode, CreateMode } from "../models/Space.js";
import { PrettyMode, TraceMode, View } from "../view/View.js";
import { getBallParams, getInfoParams } from "./params.js";
import { takeFocusOff, cursorPoint, sceneToJson, restoreSceneFromJson } from "./utils.js";

export class Controller 
{

    public space: Space;
    public view: View;

    private intervalId = 0;   // base field for timeMode property

    private _createMode = CreateMode.Ball;

    private _mousePos = new Point(0, 0);

    constructor(space: Space, view: View) {
        this.space = space;
        this.view = view;
        // set UI
        this.setModelSize(space.width, space.height);        
        this.timeMode = TimeMode.Stop;
        this.createMode = CreateMode.Ball;
        //
        this.addEventHandlers();
        this.addDataHandlers() 
    }

    addEventHandlers() 
    {
        // Info params changed
        document.getElementById("infoParams")!.addEventListener("keydown", (e: KeyboardEvent) => 
        {   
            if (e.key == "Enter") {
                const ps = getInfoParams();
                this.setModelSize(ps.h, ps.w);
                ps.h = ps.w = undefined;
                Object.assign(glo, ps);
                takeFocusOff();
            }      
        });  

        // Start-stop model time
        document.getElementById("runButton")!.addEventListener("click", () => 
        {
            this.timeMode = this.timeMode == TimeMode.Stop ? 
                            TimeMode.Play : 
                            TimeMode.Stop;
        });

        // Open help page
        document.getElementById("helpButton")!.addEventListener("click", () => 
        {
            window.open("help.html", "_blank")?.focus();
        });

        // Clear Space
        document.getElementById("clearButton")!.addEventListener("click", () => 
        {       
            this.space.clear();   
            this.timeMode = TimeMode.Stop;
            glo.time = 0;
            this.view.draw();
            this.view.showTimeAndEnergy();
        });


        // Set Create Mode
        document.getElementById("createMode")!.addEventListener("change", (e: Event) =>
        {
            let str = (e.target as HTMLSelectElement).value;
            const key = str as keyof typeof CreateMode;
            this.createMode = CreateMode[key];

            let si = document.getElementById("infoParams")!.style;
            let sb = document.getElementById("ballParams")!.style;
            let sl = document.getElementById("lineParams")!.style;
            let sk = document.getElementById("linkParams")!.style;
            
            si.display = sb.display = sl.display = sk.display = "none";

            switch (this.createMode) {
                case CreateMode.Info: si.display = "inline"; break;
                case CreateMode.Ball: sb.display = "inline"; break;
                case CreateMode.Line: sl.display = "inline"; break;
                case CreateMode.Link: sk.display = "inline"; break;
                default: break;
            }         
        });       

        // Pretty mode: Draft-Beauty toggle
        document.getElementById("prettyModeCb")!.addEventListener("click", () => {
            this.view.prettyMode = this.view.prettyMode === PrettyMode.Draft
                ? PrettyMode.Beauty
                : PrettyMode.Draft;
            this.view.draw();
        });  
        
        // Trace mode: Yes-No toggle
        document.getElementById("traceModeCb")!.addEventListener("click", () => {
            this.view.traceMode = this.view.traceMode === TraceMode.Yes
                ? TraceMode.No
                : TraceMode.Yes;
            if (this.view.traceMode === TraceMode.No) {
                this.view.clearTrace();
            }
        });

        // Кey commands
        document.addEventListener("keydown", (e) => {
            switch (e.key) {
                // step execution
                case 's': case 'S': case 'і': case 'І':
                    this.timeMode = TimeMode.Stop;
                    this.step();
                    break;
                case 'Delete':
                    this.space.deleteSelected(this.createMode);
                    this.view.draw();
                    break;
            }
        });
    }

    // повертає серіалізовану модель у вигляді рядку JSON
    getCurrentModelAsJson(): string {
        return sceneToJson(this.space);
    }

    // оновлює модель з рядку JSON
    setCurrentModelWithJson(jsonStr: string ) {
        restoreSceneFromJson(jsonStr, this.space);
        this.timeMode = TimeMode.Stop;
        this.view.draw();
    }


    addDataHandlers() 
    {
        const sceneSelect = <HTMLSelectElement>document.getElementById("sceneSelect");
        const sceneName = <HTMLInputElement>document.getElementById("sceneName");
        const saveSceneButton = <HTMLButtonElement>document.getElementById("saveSceneButton");
        const removeSceneButton = <HTMLButtonElement>document.getElementById("removeSceneButton");

        function fillSavedSelect() {
            const keys = Object.keys(localStorage);
            keys.sort();
            sceneSelect.innerHTML = "";
            // Add options to savedSelect element. One option for every key.
            keys.forEach((key) => {
                const option = document.createElement("option");
                option.value = key;
                option.textContent = key;
                sceneSelect.appendChild(option);
            });
        }

        // Зберегти сцену в базі даних
        //
        saveSceneButton.addEventListener("click", () => {
            if (!sceneName.value) 
                return;
            const script = this.getCurrentModelAsJson();          
            localStorage.setItem(sceneName.value, script);
            fillSavedSelect();
        });
        
        // Завантажити сцену з бази даних
        // 
        sceneSelect.addEventListener("click",   () => {
            let key = sceneSelect.selectedOptions[0].value;
            const val = localStorage.getItem(key);
            if (val) {
                this.setCurrentModelWithJson(val);
            } else {
                alert("No script");
            }
        });     
 
        // Видалити сцену з бази даних
        //
        removeSceneButton.addEventListener("click", () => {
            let key = sceneName.value;
            const val = localStorage.getItem(key);
            if (val) {
                localStorage.removeItem(key);
                fillSavedSelect();
                // Show the first scene
                if (sceneSelect.options.length > 0) {
                    sceneSelect.dispatchEvent(new Event("change"));
                }
            }

        });

        fillSavedSelect();
        this.view.draw();

    }
 


    //#region Mouse Handlers

    setBallHandlers() 
    {
        let p0: Point | null = null;   // в p0 смещение курсора от центра шара
        let ball: Ball | null = null;
        let ballVelo: Ball | null = null;
        let isMousePressed = false;

        doc.canvas.onmousedown = (e) => {
            isMousePressed = true;

            p0 = cursorPoint(e);
            ballVelo = this.space.ballVeloUnderPoint(p0);
            if (ballVelo) {
                return;
            }

            ball = this.space.ballUnderPoint(p0);
            if (ball != null) {
                // в p0 смещение курсора от центра шара
                p0 = { x: ball.x - p0.x, y: ball.y - p0.y };
                this.space.selBall = ball;
            }
            
        };

        doc.canvas.onmousemove = (e) => {
            let p = cursorPoint(e);
            this._mousePos = p;

            if (!isMousePressed) return;

            // change mouse cursor on velo
            // doc.canvas.style.cursor = this.box.ballVeloUnderPoint(p) ? "pointer" : "auto";

            if (ballVelo) {
                ballVelo.vx = (p.x - ballVelo.x) / glo.Kvelo;
                ballVelo.vy = (p.y - ballVelo.y) / glo.Kvelo;
                this.view.draw();
                return;
            }
            if (ball) {
                ball.x = p.x + p0!.x;
                ball.y = p.y + p0!.y;
                this.view.draw();
                return;
            }
            // creating a new ball
            this.view.draw();
            this.view.drawGrayCircle(p0!, p);
        };

        doc.canvas.onmouseup = (e) => {

            if (!ball && !ballVelo) {
                let p = cursorPoint(e);
                let r = G.distance(p0!, p);
                // create a new ball with params
                if (r > 2) {
                    let ballParams = getBallParams();
                    let newBall = new Ball(p0!.x, p0!.y, r, "red", 0, 0, ballParams.st === 1, ballParams.m);
                    this.space.addBall(newBall);
                    this.space.selBall = newBall;
                }
            }
            this.view.draw();
            isMousePressed = false;
        }
    }


    setLineHandlers() {
        let p0: Point | null = null;

        doc.canvas.onmousedown = (e) => {
            p0 = cursorPoint(e);
            let line = this.space.lineUnderPoint(p0);
            if (line) {
                this.space.selLine = line;
            }         
        };

        doc.canvas.onmousemove = (e) => {
            let p = cursorPoint(e);
            this._mousePos = p;

            if (p0) {
                this.view.draw();
                this.view.drawGrayLine(p0, p);
            }

        };

        doc.canvas.onmouseup = (e) => {
            if (p0 === null)
                return;
            let p = cursorPoint(e);
            // Create new line
            if (G.distance(p0, p) > 2) {
                let l = new Line(p0.x, p0.y, p.x, p.y);
                this.space.addLine(l);
                this.space.selLine = l;
            }
            p0 = null;
            this.view.draw();
        };
    }


    setLinkHandlers() {
        let lastClickedBall: Ball | null = null;

        doc.canvas.onmousedown = (e) => {

            let p = cursorPoint(e);

            let ball = this.space.ballUnderPoint(p);

            if (ball === null || ball === lastClickedBall) {
                const link = this.space.linkUnderPoint(p);
                if (link) {
                    this.space.selLink = link;
                    this.view.draw();
                    return;
                }
                return;
            }
            if (lastClickedBall === null) {
                lastClickedBall = ball;
                return;
            }
            

            const link = new Link(lastClickedBall, ball);
            this.space.addLink(link);
            this.space.selLink = link;
            lastClickedBall = null;
            this.view.draw();
        };

        doc.canvas.onmousemove = (e) => {
            this._mousePos = cursorPoint(e);
        };

        doc.canvas.onmouseup = (e) => {
        }
    }

//#endregion  Mouse Handlers

    //#region Mode props`

    set timeMode(mode: TimeMode) {
        if (mode === TimeMode.Play && this.intervalId === 0) {
            this.intervalId = setInterval(() => {
                this.step();
            }, glo.INTERVAL);
        } else {
            clearInterval(this.intervalId);
            this.intervalId = 0;
            this.view.showTimeAndEnergy();
        }
    }

    get timeMode(): TimeMode {
        return this.intervalId ? TimeMode.Play : TimeMode.Stop;
    }


    set createMode(value: CreateMode) 
    {
        this._createMode = value;

        // switch mouse handlers
        if (value === CreateMode.Ball) {
            this.setBallHandlers();
        } else if (value === CreateMode.Line) {
            this.setLineHandlers();
        } else if (value === CreateMode.Link) {
            this.setLinkHandlers();
        }
        
    }

    get createMode() {
        return this._createMode;
    }

//#endregion Mode props          

    

    setModelSize(h: number, w: number) {
        document.documentElement.style.setProperty('--canvas-width', w+'px');
        document.documentElement.style.setProperty('--canvas-height', h+'px');
        // document.getElementById("savedSceneText")!.style.width = (w - 125)+'px'; 
        this.space.setSize(w, h); 
        doc.canvas.height = h;
        doc.canvas.width = w;
        doc.canvas2.height = h;
        doc.canvas2.width = w;
        this.view.draw();
    }

    step() { 
        glo.time++;
        this.space.balls.forEach( b => b.move() )
        this.space.collectDots();
        this.view.draw();
        // time indicator
        if (glo.time % 10 === 0) {
            this.view.showTimeAndEnergy();
        }
    }

}

