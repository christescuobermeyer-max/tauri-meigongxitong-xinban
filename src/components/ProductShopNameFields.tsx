import { useId } from "react";
import type { ShopNameMode } from "../types";

export interface ProductShopNameProps {
  shopName: string;
  setShopName: (value: string) => void;
  shopNameMode: ShopNameMode;
  setShopNameMode: (mode: ShopNameMode) => void;
}

export default function ProductShopNameFields({
  shopName, setShopName, shopNameMode, setShopNameMode,
}: ProductShopNameProps) {
  const modeId = useId();
  const nameId = useId();
  const includeShopName = shopNameMode === "with";

  return (
    <>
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
      </div>
      <div className="field">
        <label className="field__label" htmlFor={nameId}>店铺名称</label>
        <input
          id={nameId}
          className="input"
          placeholder="例如：阿牛黄焖鸡米饭（火车站店）"
          value={shopName}
          onChange={(event) => setShopName(event.target.value)}
          disabled={!includeShopName}
          maxLength={40}
        />
        <span className="field__hint">
          {includeShopName ? "请填写要显示在图中的店铺名称" : "无需填写店铺名称，生成时会去掉参考图中的店名"}
        </span>
      </div>
    </>
  );
}
