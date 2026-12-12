import { deepEqual, equal } from "node:assert/strict";
import { bounds, cropFrame, frameBounds, initialFrame, initialHistory, pushFrame, rotateFrame, visibleMarks } from "../src/lib/image-edit/canvas-geometry";
import { buildImageEditPrompt } from "../src/lib/image-edit/prompt";
import { imageEditGuideOrder, resolveImageEditReferences } from "../src/lib/image-edit/references";

const marked = { ...initialFrame, marks: [{ type: "box" as const, region: { x: 40, y: 25, width: 20, height: 10 } }] };
const cropped = cropFrame(marked, { x: 10, y: 5, width: 80, height: 40 }, 100, 60);
const rotated = rotateFrame(cropped, 100, 60);
deepEqual(frameBounds(rotated, 100, 60), { x: 15, y: 10, width: 40, height: 80 });
deepEqual(rotated.marks, [{ type: "box", region: { x: 10, y: 30, width: 10, height: 20 } }]);
let fullTurn = cropped;
for (let i = 0; i < 4; i++) fullTurn = rotateFrame(fullTurn, 100, 60);
deepEqual(fullTurn, cropped);
equal(cropFrame(marked, bounds(100, 60), 100, 60), marked);
equal(visibleMarks(cropFrame(marked, bounds(10, 10), 100, 60), 100, 60).length, 0);
const history = pushFrame(pushFrame(initialHistory, cropped), rotated);
const branched = pushFrame({ ...history, index: 1 }, marked);
deepEqual(branched.frames, [initialFrame, cropped, marked]);

const instruction = "以参考图为底图，把原图菜品放到盘里";
deepEqual(imageEditGuideOrder(2, 1, instruction, { reference: true, index: 0 }), { guideIndex: 4, targetIndex: 1 });
deepEqual(imageEditGuideOrder(2, 1, instruction, { reference: false, index: 1 }), { guideIndex: 4, targetIndex: 3 });
deepEqual(imageEditGuideOrder(2, 1, "换背景", { reference: false, index: 1 }), { guideIndex: 4, targetIndex: 2 });
const prompt = buildImageEditPrompt({ kind: "product", shopName: "店铺", instruction, referenceUrls: ["a", "b"], optionalReferenceUrls: ["c"], guide: { guideIndex: 4, targetIndex: 1 } });
equal(prompt.includes("第 4 张是第 1 张的圈选引导图"), true);
equal(prompt.includes("这 2 张产品图"), true);

const products = ["a", "b", "c", "d"].map((productOssUrl) => ({ productOssUrl }));
const reference = [{ productOssUrl: "base" }];
deepEqual(resolveImageEditReferences(products, reference, instruction), ["base", "a", "b", "c", "d"]);
deepEqual(imageEditGuideOrder(4, 1, instruction, { reference: true, index: 0 }), { guideIndex: 6, targetIndex: 1 });
deepEqual(imageEditGuideOrder(4, 1, instruction, { reference: false, index: 3 }), { guideIndex: 6, targetIndex: 5 });
