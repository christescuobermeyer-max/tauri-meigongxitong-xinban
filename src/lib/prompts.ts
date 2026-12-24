import type { AppearanceOptions, BrandStyle, Platform, ThemeColor } from "../types";

export type { AppearanceOptions } from "../types";

const THEME_COLOR_HINTS: Record<ThemeColor, string> = {
  light: "整体采用浅色主题配色，以明亮干净的浅色调（白、米、奶油等）作为画面主色，营造清新通透的视觉感",
  dark: "整体采用深色主题配色，以沉稳深邃的深色调（深棕、墨黑、暗夜蓝等）作为画面主色，营造高端质感与戏剧氛围",
  red: "整体采用红色主题配色，以红色作为画面主色调，营造热情诱人、食欲浓烈的氛围",
  yellow: "整体采用黄色主题配色，以黄色作为画面主色调，营造温暖明亮、活力诱人的氛围",
  orange: "整体采用橙色主题配色，以橙色作为画面主色调，营造食欲诱人的暖橙氛围",
  softOrangeYellow: "整体采用淡橙黄色炸鸡快餐主题配色，参考上传设计图的韩式炸鸡菜单氛围：以奶油浅黄 #FFF3D1、暖白 #FFF9EC 为明亮底色，搭配柔和淡橙 #F4A043、酥脆金黄 #F5B735，辅以少量番茄红 #E64224 和深可可棕 #4A2519 用于标题、强调与局部品牌色块；加入温暖柔光、轻微纸感和少量手绘闪光或皇冠点缀，营造明快热闹、香脆诱人的商业快餐摄影氛围，尤其适合炸鸡、汉堡但不限制其他品类。对炸鸡自然表现松脆面衣与金黄质感，其他菜品保留自身真实颜色、形状与食材；淡橙黄色只约束背景、装饰、文字配色与环境光，不改变菜品主体、文字内容、版式或构图；避免荧光黄、大面积高饱和橙红、黑暗焦糊感和赛博科技风",
  citrusGreen: "整体采用青柠果绿主题配色，以深草绿 #34741E 作为基底，明亮果绿 #74B75A 与嫩芽绿 #6DBC4F 作为主要层次，搭配浅青柠 #BFEA92 和奶油白 #FFFDF4；整体清新、鲜活、自然，适合柠檬、鲜果、茶饮等品类；避免荧光绿、纯绿大面积铺满和赛博科技风",
  freshGreen: "整体采用清新轻食绿白主题，参考清新绿色轻食菜单海报的视觉氛围：以暖白 #FFFDF4、浅米白为大面积明亮留白底色，搭配柔和嫩芽绿 #A8C96D、自然叶片绿 #77A938 和少量深叶绿 #527B24；绿色用于标题、细线、局部色块与画面边缘的自然枝叶装饰，可点缀少量真实蔬果，营造明亮、清爽、有机、轻盈的商业食品摄影氛围，尤其适合轻食、沙拉、谷物碗与果蔬餐但不限制菜品品类。保留主体食物真实自然的颜色与细节，主题色只约束背景、装饰和环境氛围，不改变食物主体、文字内容、版式或构图；避免深绿大面积铺底、荧光绿、过饱和配色和赛博科技感",
  blue: "整体采用深蓝主题配色。主背景色以深蓝 #262C75 为主，暗部和边缘可用更深的 #20245F，形成稳重的外卖品牌头图底色；辅助色使用低饱和蓝灰 #6F77A8，用于小字、品牌标识、细线和弱化装饰，文字要克制、清晰；食物区域色使用暖白、奶白、浅米白 #F4F0E7 和 #FFF8ED，承托碗盘、菜品和留白区域，避免纯白刺眼。整体风格参考高质感外卖店铺头图：上半部是干净深蓝品牌区，下半部是暖白食物展示区，食物主体突出，旁边可搭配少量小盘或圆形辅图，画面干净商业化，不要做成霓虹科技风、赛博科技风或彩色渐变",
  pink: "整体采用浅粉色主题配色，以明亮柔和、低饱和的暖浅粉、奶油粉、樱花粉（约 #F7D6DC、#FBE5E3）作为大面积主题背景，搭配少量暖白 #FFF7F2 自然过渡，营造清新轻盈、柔和通透的视觉氛围；该主题色只约束画面背景与环境氛围，不规定文字内容、版式、构图、装饰元素或食物摆放，避免玫红、荧光粉、紫粉和大面积高饱和艳粉",
  deepSea: "整体采用深海冰川蓝主题配色，可用于任何菜品，不限定食物品类。主色使用深海墨蓝 #062333 作为大面积背景与暗部，辅色使用冰川浅青 #BFEAF2 用于背景冷调层次、局部高光、边缘光和装饰性光影，并搭配少量冷白 #F5FCFF 提升洁净通透感；保留产品主体本身的真实自然色彩，让食物成为视觉焦点。整体营造清凉、纯净、通透、有质感的商业食品氛围，不要使用暖黄、土棕或过度饱和的背景色，不要做成赛博科技风或霓虹渐变；该主题色只约束画面背景与环境氛围，不改变真实产品主体、文字内容、版式或构图",
};

const BRAND_STYLE_HINTS: Record<BrandStyle, string> = {
  young: "整体走年轻化风格，配色活泼、构图大胆，富有视觉活力，符合年轻消费群体审美",
  lifeFire: "整体走生活烟火风格，氛围真实接地气，富有市井烟火气息和生活温度",
  fresh: "整体走清爽风格，画面干净简约，色彩明快不杂乱，给人清爽舒适的观感",
};

function buildAppearanceClause(themeColor?: ThemeColor, brandStyle?: BrandStyle): string {
  const parts: string[] = [];
  if (themeColor && THEME_COLOR_HINTS[themeColor]) parts.push(THEME_COLOR_HINTS[themeColor]);
  if (brandStyle && BRAND_STYLE_HINTS[brandStyle]) parts.push(BRAND_STYLE_HINTS[brandStyle]);
  return parts.length ? parts.join("；") + "。" : "";
}

export function buildAvatarPrompt(shopName: string, appearance: AppearanceOptions = {}): string {
  const name = shopName.trim();
  const appearanceClause = buildAppearanceClause(appearance.themeColor, appearance.brandStyle);
  return `输入的店铺名：${name}。请参考输入的店铺名和上传的产品图，为这个店铺设计生成一张醒目且极具冲击力的广告电商头像logo图，采用极具戏剧性的商业食品摄影风格，商业海报式的构图，以及高端诱人的快餐广告美学。画面中需要包含店铺名“${name}”作为主标题，并搭配1-2行品类标语或氛围文案（如菜品特色、口感描述等），文字需有大小层次感，主标题最大最醒目，副文案适当缩小作为点缀。画面必须为1:1正方形构图，铺满整个正方形画面，不要圆形边框，不要圆形徽章，不要圆形裁切，内容需覆盖全部页面${appearanceClause ? "。" + appearanceClause : ""}`;
}

export function buildAvatarCategoryPrompt(
  shopName: string,
  category: string,
  appearance: AppearanceOptions = {}
): string {
  const name = shopName.trim();
  const categoryName = category.trim();
  const appearanceClause = buildAppearanceClause(appearance.themeColor, appearance.brandStyle);
  return `输入的店铺名：${name}。店铺经营品类：${categoryName}。请参考输入的店铺名、店铺经营品类和上传的产品图中的食物，为这个店铺设计生成一张醒目且极具冲击力的广告电商头像logo图，采用极具戏剧性的商业食品摄影风格，商业海报式的构图，以及高端诱人的快餐广告美学。头像内容必须紧扣上传的产品图中的食物主体和该店铺经营品类，不能脱离上传的食物另起炉灶。画面中需要包含店铺名“${name}”作为主标题，并搭配1-2行品类标语或氛围文案（如菜品特色、口感描述等），文字需有大小层次感，主标题最大最醒目，副文案适当缩小作为点缀。画面必须为1:1正方形构图，铺满整个正方形画面，不要圆形边框，不要圆形徽章，不要圆形裁切，内容需覆盖全部页面${appearanceClause ? "。" + appearanceClause : ""}`;
}

export function buildStorefrontPrompt(
  shopName: string,
  category = "",
  appearance: AppearanceOptions = {}
): string {
  const name = shopName.trim();
  const categoryName = category.trim();
  const categoryText = categoryName ? `店铺经营品类：${categoryName}。` : "";
  const appearanceClause = buildAppearanceClause(appearance.themeColor, appearance.brandStyle);
  return `输入的店铺名：${name}。${categoryText}请参考上传的产品图，为这个店铺设计生成一张醒目且极具冲击力的16:9横版店招宣传图，采用极具戏剧性的商业食品摄影风格、商业海报式的构图，以及高端诱人的快餐广告美学。店招内容必须紧扣上传产品图中的真实食物主体、店铺经营品类和店铺名，不能脱离上传的食物与经营品类另起炉灶，不能凭空更换成其他食物。画面需要适合外卖店铺顶部店招展示：横向空间开阔，主体食物清晰突出，背景具备丰富的环境氛围、光影层次和视觉冲击力。画面中需要包含店铺名“${name}”作为主标题文字，并搭配1-2行品类标语或氛围文案（如菜品特色、口感描述、品牌口号等），文字需有大小层次感，主标题最大最醒目，副文案适当缩小作为点缀，整体文字排版自然融入画面左侧或右侧区域。整体视觉要符合“${categoryName || "该"}”品类的消费场景和菜品气质。画布必须为真正的16:9横版构图，画面从最上缘连续铺满到最下缘并覆盖四边；严禁顶部或底部添加白边、空白条、留白区、边框或画框，严禁把横幅缩小后嵌在更大的画布中央，严禁 letterbox 效果。不要生成1:1，不要生成其他比例，不要后期裁切成横版。图中不要加入促销价格、满减信息、二维码、地址、电话、联系方式或其他无关营销元素。${appearanceClause}`;
}

export function buildPosterPrompt(
  shopName: string,
  category = "",
  appearance: AppearanceOptions = {}
): string {
  const name = shopName.trim();
  const categoryName = category.trim();
  const categoryText = categoryName ? `店铺经营品类：${categoryName}。` : "";
  const appearanceClause = buildAppearanceClause(appearance.themeColor, appearance.brandStyle);
  return `输入的店铺名：${name}。${categoryText}请参考上传的产品图，为这个店铺设计生成一张醒目且极具冲击力的21:9横版广告电商海报图，采用极具戏剧性的商业食品摄影风格、商业海报式的构图，以及高端诱人的快餐广告美学。海报内容必须紧扣上传产品图中的真实食物主体、店铺经营品类和店铺名，不能脱离上传的食物与经营品类另起炉灶，不能凭空更换成其他食物。海报画布宽高比必须严格为21:9，必须直接生成21:9比例，不要生成16:9，不要生成1:1，不要生成3:4，不要改成其他比例，不要后期裁切成21:9。画面采用电影级宽银幕叙事构图：横向排布多组视觉元素，可以从不同角度展示食物、加入丰富的氛围光影和装饰性背景层次，画面从左到右要有视觉流动感和节奏感。画面中需要包含店铺名“${name}”作为主标题文字，并搭配1-2行品类标语或氛围文案（如菜品特色、口感描述、品牌口号等），文字需有大小层次感，主标题最大最醒目，副文案适当缩小作为点缀，整体文字排版自然融入画面。整体视觉要符合“${categoryName || "该"}”品类的消费场景和菜品气质。图中不要加入促销价格、满减信息、二维码、地址、电话、联系方式或其他无关营销元素。${appearanceClause}`;
}

export function buildProductPrompt(
  shopName: string,
  productName: string,
  platform: Platform,
  appearance: AppearanceOptions = {},
  options: { includeShopName?: boolean; includeProductName?: boolean } = {}
): string {
  const name = shopName.trim();
  const product = productName.trim();
  const layout =
    platform === "meituan"
      ? "横版产品图"
      : "正方形产品图";
  const appearanceClause = buildAppearanceClause(appearance.themeColor, appearance.brandStyle);
  const includeShopName = options.includeShopName !== false;
  const includeProductName = options.includeProductName !== false;
  const productNameIntro = includeProductName ? `产品名称：${product}。` : "生成时产品名称为空。";
  const productNameInstruction = includeProductName
    ? `并写入产品名称“${product}”在图中。`
    : "不要写入产品名称文字，也不要保留参考产品图中的原产品名或其他产品名称文字。";
  const shopInstruction = includeShopName
    ? `输入的店铺名：${name}。请参考输入的店铺名设计画面，并在图中准确写入店铺名“${name}”。`
    : "不要写入店铺名称，也不要保留参考产品图中的店名或店铺标识。";
  return `${shopInstruction}${productNameIntro}将上传的产品图中的主题背景重新设计更加具有视觉冲击力和吸引力的背景图，${productNameInstruction}保持上传产品图中的主体食物不变，只强化背景氛围、光影层次和整体视觉吸引力，生成一张适合外卖平台展示的${layout}。${appearanceClause}`;
}

export function buildAllProductsClause(count: number): string {
  return `本张成图必须同时展示全部${count}款产品，每款都要清晰可辨，逐一对照参考图检查，不能遗漏、合并、重复或另换产品。保留各款的真实外形、颜色、食材和质感。根据画幅调整大小、位置和主次，统一透视、光影和背景，将所有产品自然摆放在同一场景中，避免遮挡和裁切，不要做成拼贴或分格排版。`;
}

export function buildProductBatchPrompt(
  shopName: string,
  productName: string,
  platform: Platform,
  appearance: AppearanceOptions = {},
  options: {
    includeShopName?: boolean;
    includeProductName?: boolean;
    matchReferenceBowl?: boolean;
    productSet?: { sizes: number[]; focusIndex: number };
  } = {}
): string {
  const name = shopName.trim();
  const product = productName.trim();
  const layout = platform === "meituan" ? "横版产品图" : "正方形产品图";
  const appearanceClause = buildAppearanceClause(appearance.themeColor, appearance.brandStyle);
  const includeShopName = options.includeShopName !== false;
  const includeProductName = options.includeProductName !== false;
  const productNameIntro = includeProductName ? `产品名称：${product}。` : "生成时产品名称为空。";
  const shopIntro = includeShopName ? `输入的店铺名：${name}。` : "";
  const copyReplacement = !includeShopName
    ? "不要写入店铺名称，清除参考图中的店名、店铺标识和原产品文案。" +
      (includeProductName
        ? `仅在原文案排版区域写入产品名称“${product}”。`
        : "不要写入产品名称文字，原文案区域用周围背景自然补齐。")
    : includeProductName
      ? `请把第1张图中的店铺名、产品名或其他原有产品文案替换为店铺名“${name}”和产品名称“${product}”，并自然融入原参考图的文案排版区域。`
      : `请把第1张图中的店铺名、产品名或其他原有产品文案替换为店铺名“${name}”；生成时产品名称为空，不要写入产品名称文字，也不要保留参考设计风格图里的原产品名。`;
  if (options.productSet) {
    const { sizes, focusIndex } = options.productSet;
    const count = sizes.reduce((total, size) => total + size, 0);
    const position = sizes[0] === 1 ? "" : sizes[0] === 2
      ? ["左侧", "右侧"][focusIndex]
      : ["左上角", "右上角", "左下角", "右下角"][focusIndex];
    const sources = sizes.some((size) => size > 1)
      ? `从第2张起依次包含${sizes.join("、")}款产品，每个非空格对应一款，忽略空白格和分隔，不照搬网格。`
      : "第2张起每张参考图对应一款产品。";
    const bowl = options.matchReferenceBowl
      ? "若风格图中有碗，主打产品沿用该碗的形状、颜色、材质和边缘轮廓，其他产品独立摆放。"
      : "";
    return `${shopIntro}${productNameIntro}第1张参考图只提供设计风格，保留背景氛围、配色、光影、字体和文案排版位置，去掉原有食物、标识和文字。${sources}重点突出第2张参考图${position}的产品，放在主视觉位置，其他产品围绕它摆放。${buildAllProductsClause(count)}${copyReplacement}不要给其他产品添加名称。${bowl}生成一张适合外卖平台展示的${layout}。不要出现促销价格、满减信息、二维码、地址、电话或联系方式。${appearanceClause}`;
  }
  const bowlConsistencyClause = options.matchReferenceBowl
    ? "若第1张参考设计风格图中有碗，最终图必须沿用第1张参考设计风格图中的碗，保持碗的形状、颜色、材质和边缘轮廓一致，不得改成其他碗或改变碗的颜色；只替换碗中的食物为第2张产品图中的真实食物，不要保留第1张图的原食物。若第1张图没有碗，不要额外添加碗。"
    : "";
  return `${shopIntro}${productNameIntro}本次请求只包含两张参考图：第1张传给系统的参考图为参考设计风格图，第2张传给系统的参考图为当前需要生成的产品图。这里的第1张和第2张只代表本次单张生成请求中的两张参考图，不是产品图列表中的第1张或第2张；即使用户一次上传多张产品图，每次只从产品图列表中取当前正在生成的这一张产品图，与同一张参考设计风格图组成两图请求。请严格区分两张图的用途：以第1张参考设计风格图作为最终画面的版式模板，必须保留第1张图的背景氛围、构图结构、光影层次、配色方向和文案排版位置，让最终图一眼能看出延续了第1张图的设计风格。把第2张产品图中的真实食物主体替换进第1张图的产品主体位置，必须保留第2张图中的真实产品主体，不能凭空更换成其他食物，也不能继续保留第1张图中的原产品主体。${copyReplacement}${bowlConsistencyClause}生成一张适合外卖平台展示的${layout}。不要只根据第2张产品图单独重新设计背景，不要忽略第1张参考设计风格图，不要出现促销价格、满减信息、二维码、地址、电话、联系方式或其他无关营销元素。${appearanceClause}`;
}
