import { deepEqual, equal, ok } from "node:assert/strict";
import { readProjectFile } from "./helpers/source-tree.mjs";
import { createAnimationQueue, queuedAhead, type AnimationQueueState } from "../src/lib/product-animation/run-queue";

const states: AnimationQueueState[] = [];
const queue = createAnimationQueue((state) => states.push(state));
const log: string[] = [];
let active = 0;
let maxActive = 0;
const gates = new Map<string, () => void>();
const job = (name: string) => () => new Promise<string>((resolve) => {
  active++;maxActive = Math.max(maxActive, active);log.push(`start ${name}`);
  gates.set(name, () => { active--;log.push(`end ${name}`);resolve(name); });
});
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const store1 = queue.run("store-1", job("1"));
const store2 = queue.run("store-2", job("2"));
const store3 = queue.run("store-3", job("3"));
await tick();
deepEqual(states.at(-1), { running: "store-1", waiting: ["store-2", "store-3"] }, "店铺1在做，2、3按顺序排队");
equal(queuedAhead(states.at(-1)!, "store-3"), 2, "店铺3前面有 2 个");
equal(queuedAhead(states.at(-1)!, "store-1"), -1, "正在做的不算排队");

store2.drop();
deepEqual(states.at(-1), { running: "store-1", waiting: ["store-3"] }, "排队中取消，立即让出位置");
gates.get("1")!();
equal(await store1.promise, "1");
equal(await store2.promise, null, "取消的店铺不执行");
await tick();
deepEqual(states.at(-1), { running: "store-3", waiting: [] }, "店铺1做完自动轮到店铺3");
gates.get("3")!();
equal(await store3.promise, "3");
deepEqual(log, ["start 1", "end 1", "start 3", "end 3"]);
equal(maxActive, 1, "同一时间只做一张动图");

const failed = queue.run("store-4", () => Promise.reject(new Error("编码失败")));
const after = queue.run("store-5", async () => "5");
await failed.promise.catch(() => undefined);
equal(await after.promise, "5", "上一个失败不影响后面的店铺");
deepEqual(states.at(-1), { running: null, waiting: [] });
const read = (path: string) => readProjectFile(new URL(`../${path}`, import.meta.url), "utf8");
const shared = read("src/hooks/useProductAnimation.ts");
equal((shared.match(/useAnimationStore\(userId, "store-\d+", shared\)/g) ?? []).length, 10, "动图制作应有店铺1–店铺10");
ok(shared.includes("createAnimationQueue"), "所有店铺共用一个排队器");
ok(read("src/hooks/useAnimationStore.ts").includes("shared.queue.run(storeKey"), "图片做动效要进排队");
ok(read("src/hooks/useVideoAnimation.ts").includes("queue.run(storeKey"), "视频转动图也要进排队");
ok(read("src/components/workspace/ProductAnimationWorkspacePage.tsx").includes("<MultiStoreTabs"), "页面要显示店铺标签");
console.log("动图排队：一次一张、按顺序轮流、可取消排队、失败不卡队列 通过");
