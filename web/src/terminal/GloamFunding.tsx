"use client";

import { useT } from "@/lib/i18n";
import { useGloamFunding } from "@/world/logic/useGloamFunding";

/** A second way to reach the same address, drawn from world/logic/useGloamFunding.ts. */
export function GloamFunding({ address, chainId }: { address: string; chainId: number }) {
  const t = useT();
  const { href, status, copyAddress, copyBlocked } = useGloamFunding({ address, chainId });
  if (!href) return null;
  return (
    <>
      <h3>{t("fund.gloam.title")}</h3>
      <p>{t("fund.gloam.body")}</p>
      <p>{t("fund.gloam.public")}</p>
      <p>{t("fund.gloam.beta")}</p>
      <p>{t("fund.gloam.steps")}</p>
      <p>{t("fund.gloam.unchanged")}</p>
      <button
        type="button"
        className="flow-secondary"
        disabled={copyBlocked}
        onClick={() => void copyAddress()}
      >
        {t(status === "copying" ? "fund.gloam.copying" : "fund.gloam.copy")}
      </button>
      {status === "copied" && <p role="status">{t("fund.gloam.copied")}</p>}
      {status === "failed" && <div role="alert">
        <p>{t("fund.gloam.copyFailed")}</p>
        <p className="funding-address">{address}</p>
      </div>}
      <a
        className="flow-secondary"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("fund.gloam.open")}
      </a>
    </>
  );
}
