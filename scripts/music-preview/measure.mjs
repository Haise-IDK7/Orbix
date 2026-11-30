// Run against the PR's Vite server in an isolated Edge profile.
import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const browser = spawn(
	process.env.EDGE_PATH,
	[
		"--headless=new",
		"--no-first-run",
		"--disable-background-timer-throttling",
		"--disable-renderer-backgrounding",
		"--disable-backgrounding-occluded-windows",
		"--remote-debugging-port=9223",
		"--user-data-dir=" + (await mkdtemp(join(tmpdir(), "orbix-edge-"))),
		"http://127.0.0.1:1420/scripts/music-preview/"
	],
	{ stdio: "ignore" }
);
let socket;
try {
	let target;
	for (let attempt = 0; attempt < 60 && !target; attempt++) {
		await delay(500);
		const pages = await fetch("http://127.0.0.1:9223/json/list")
			.then((r) => r.json())
			.catch(() => []);
		target = pages.find((p) => p.type === "page" && p.url.includes("music-preview"));
	}
	if (!target) throw Error("Edge scene unavailable");
	socket = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((resolve, reject) => {
		socket.onopen = resolve;
		socket.onerror = reject;
	});
	socket.send(
		JSON.stringify({
			id: 2,
			method: "Emulation.setEmulatedMedia",
			params: { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] }
		})
	);
	socket.send(JSON.stringify({ id: 3, method: "Page.bringToFront" }));
	let stats;
	for (let attempt = 0; attempt < 4; attempt++) {
		const result = new Promise((resolve, reject) => {
			socket.onmessage = ({ data }) => {
				const msg = JSON.parse(data);
				if (msg.id !== 1) return;
				if (msg.result?.exceptionDetails || msg.error) reject(Error(JSON.stringify(msg)));
				else resolve(msg.result.result.value);
			};
		});
		socket.send(
			JSON.stringify({
				id: 1,
				method: "Runtime.evaluate",
				params: {
					awaitPromise: true,
					returnByValue: true,
					expression: `(async()=>{
        for(let i=0; i<100 && !document.querySelector(".star-canvas"); i++) await new Promise(r=>setTimeout(r,100));
        const canvas=document.querySelector(".star-canvas"), crest=document.querySelector(".edge-crest");
        const start=crest.getBoundingClientRect(), first=canvas.getAttribute("aria-label");
        const times=[], original=CanvasRenderingContext2D.prototype.clearRect;
        CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas===canvas) times.push(performance.now());return original.apply(this,args);};
        await new Promise(r=>setTimeout(r,5100));
        const end=crest.getBoundingClientRect();
        const intervals=times.slice(1).map((t,i)=>t-times[i]).filter(t=>t>5).sort((a,b)=>a-b);
        return {reduced:matchMedia("(prefers-reduced-motion: reduce)").matches, visibility:document.visibilityState, offset:getComputedStyle(crest).offsetDistance,draws:times.length, medianMs:intervals[Math.floor(intervals.length/2)],p95Ms:intervals[Math.floor(intervals.length*.95)], travel:Math.hypot(end.x-start.x,end.y-start.y),advanced:first!==canvas.getAttribute("aria-label")};
    })()`
				}
			})
		);
		try {
			stats = await result;
			break;
		} catch (error) {
			if (!String(error).includes("Execution context was destroyed") || attempt === 3) throw error;
			await delay(750);
		}
	}
	console.log("Music preview sample", JSON.stringify(stats));
	if (!stats.advanced || stats.travel < 5 || stats.draws < 10)
		throw Error("Scene stopped advancing");

    let id = 10;
    async function call(method, params) {
        const request = id++;
        const reply = new Promise((resolve,reject)=>{
            socket.onmessage = ({data})=>{
                const msg=JSON.parse(data);
                if(msg.id!==request)return;
                if(msg.error || msg.result?.exceptionDetails)reject(Error(JSON.stringify(msg)));
                else resolve(msg.result);
            };
        });
        socket.send(JSON.stringify({id:request,method,params}));
        return reply;
    }
    const evaluate = expression => call("Runtime.evaluate",{expression, returnByValue:true});
    await evaluate(`document.querySelector(".star-canvas").style.visibility="hidden";
        document.getAnimations().filter(a=>a instanceof CSSAnimation).forEach(a=>a.pause());
        document.querySelector(".album-frame").pauseAnimations();`);
    async function snapshot(name) {
        await delay(150);
        const {data}=await call("Page.captureScreenshot",{format:"png"});
        await writeFile(join(tmpdir(), name+".png"),Buffer.from(data,"base64"));
    }
    await evaluate('document.querySelector(".album-frame").setCurrentTime(.65)');
    await snapshot("orbix-edge-a");
    await evaluate('document.querySelector(".album-frame").setCurrentTime(2.65)');
    await snapshot("orbix-edge-b");
    await evaluate('document.querySelector(".album-frame").style.visibility="hidden"');
    await snapshot("orbix-background-a");
    await evaluate('document.querySelector(".ambient-silhouette").getAnimations()[0].currentTime=7500');
    await snapshot("orbix-background-b");
    const transitions=await evaluate(`(()=>{
        const room=document.querySelector("main"), line=document.createElement("div");
        line.className="room-line";line.textContent="Lyrics";room.append(line);
        return ["rise","fade","slide","zoom","focus","sweep"].every(key=>{
            room.dataset.transition=key;
            return line.getAnimations().some(a=>a.animationName==="lyric-"+key);
        });
    })()`);
    if(!transitions.result.value) throw Error("Missing lyric transition");
} finally {
	socket?.close();
	browser.kill();
}
