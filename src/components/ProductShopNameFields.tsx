import { useId } from "react";
import type { ShopNameMode } from "../types";

export interface ProductShopNameProps {
  storeLabel: string;
  shopName: string;
  setShopName: (value: string) => void;
  shopNameMode: ShopNameMode;
  setShopNameMode: (mode: ShopNameMode) => void;
}

export default function ProductShopNameFields({
  storeLabel, shopName, setShopName, shopNameMode, setShopNameMode,
}: ProductShopNameProps) {
  const modeId = useId();
  const nameId = useId();
  const includeShopName = shopNameMode === "with";

  return (
    <>
      <div className="field">
        <label className="field__label" htmlFor={nameId}>
          {storeLabel} 店铺名称<span className="pa-required">必填</span>
        </label>
        <input
          id={nameId}
          className="input"
          placeholder="例如：阿牛黄焖鸡米饭（火车站店）"
          value={shopName}
          onChange={(event) => setShopName(event.target.value)}
          required
          maxLength={40}
        />
        <span className="field__hint">填写后会显示在上方店铺标签上，方便区分不同店铺</span>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={modeId}>店铺名称显示方式</label>
        <select
          id={modeId}
          className="input"
          value={shopNameMode}
          onChange={(event) => setShopNameMode(event.target.value as ShopNameMode)}
        >
          <option value="with">带店铺名称</option>
          <option value="without">不带店铺名称</option>
        </select>
        <span className="field__hint">
          {includeShopName ? "店铺名称会显示在图片上" : "店名仅用于店铺标签和历史记录，不显示在图片上"}
        </span>
      </div>
    </>
  );
}
