import { useMemo, useState } from "react";
import { useAuthedQuery as useQuery } from "../lib/authedConvex";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { useT, useLang } from "../lib/i18n";
import { money, formatDate } from "../lib/format";
import { PageHeader, Icon, Spinner, Empty } from "../components/ui";
import { InvoiceQuickShare, InvoiceBatchShare } from "./InvoiceView";

const STATUS: Record<string, [string, string, string]> = {
  draft: ["مسودة", "Draft", "badge-warning"],
  approved: ["معتمدة", "Approved", "badge-success"],
  cancelled: ["ملغاة", "Cancelled", "badge-danger"],
};

export default function Invoices() {
  const t = useT(); const { lang } = useLang();
  const navigate = useNavigate();
  const [status, setStatus] = useState<string>("");
  // فروع مختارة (فارغة = كل الفروع). "__none" = فواتير بدون فرع.
  const [selBranches, setSelBranches] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [sharingId, setSharingId] = useState<string | null>(null);
  // فواتير محددة لإرسالها معًا على واتساب
  const [picked, setPicked] = useState<string[]>([]);
  const [batch, setBatch] = useState<string[] | null>(null);
  const togglePick = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const all = useQuery(api.invoices.list, status ? { status: status as any } : {});

  const toggleBranch = (b: string) =>
    setSelBranches((prev) => { const n = new Set(prev); n.has(b) ? n.delete(b) : n.add(b); return n; });

  // الفروع المستخدمة فعلًا في الفواتير — لا حاجة لجدول فروع منفصل
  const branches = useMemo(() => {
    if (!all) return [];
    return [...new Set(all.map((i) => i.branch).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "ar"));
  }, [all]);
  const hasNoBranch = useMemo(() => (all ?? []).some((i) => !i.branch), [all]);

  const invoices = useMemo(() => {
    if (!all) return [];
    const q = search.trim().toLowerCase();
    return all.filter((inv) => {
      if (selBranches.size > 0) {
        const ok = inv.branch ? selBranches.has(inv.branch) : selBranches.has("__none");
        if (!ok) return false;
      }
      if (!q) return true;
      return [inv.number, inv.customerName, inv.branch].some((f) => f?.toLowerCase().includes(q));
    });
  }, [all, selBranches, search]);

  if (all === undefined) return <Spinner />;

  return (
    <div className="animate-in">
      <PageHeader title={t("الفواتير", "Invoices")} subtitle={t(`${invoices.length} فاتورة`, `${invoices.length} invoices`)}
        actions={<Link to="/invoice/new" className="btn-primary"><Icon name="plus" size={16} /> {t("فاتورة جديدة", "New")}</Link>} />

      <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
        {["", "approved", "draft", "cancelled"].map((s) => (
          <button key={s} className={status === s ? "btn-primary" : "btn-ghost"} onClick={() => setStatus(s)}>
            {s === "" ? t("الكل", "All") : t(STATUS[s][0], STATUS[s][1])}
          </button>
        ))}
        <input className="field" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder={t("ابحث برقم الفاتورة أو العميل أو الفرع…", "Search number, customer or branch…")}
          style={{ width: "auto", flex: "1 1 220px", minWidth: 180 }} />
      </div>

      {/* فلتر الفروع — اختيار متعدد (اضغط الفروع اللي عايزها) */}
      {branches.length > 0 && (
        <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
          <span className="text-muted" style={{ fontSize: 12, fontWeight: 700 }}>{t("الفروع:", "Branches:")}</span>
          <button className={selBranches.size === 0 ? "btn-primary" : "btn-ghost"} style={{ padding: "5px 12px", fontSize: 13 }} onClick={() => setSelBranches(new Set())}>
            {t("الكل", "All")}
          </button>
          {branches.map((b) => (
            <button key={b} className={selBranches.has(b) ? "btn-primary" : "btn-ghost"} style={{ padding: "5px 12px", fontSize: 13 }} onClick={() => toggleBranch(b)}>
              {selBranches.has(b) && <Icon name="check" size={12} />} {b}
            </button>
          ))}
          {hasNoBranch && (
            <button className={selBranches.has("__none") ? "btn-primary" : "btn-ghost"} style={{ padding: "5px 12px", fontSize: 13 }} onClick={() => toggleBranch("__none")}>
              {selBranches.has("__none") && <Icon name="check" size={12} />} {t("بدون فرع", "No branch")}
            </button>
          )}
          {selBranches.size > 0 && (
            <span className="text-muted" style={{ fontSize: 11.5 }}>
              {t(`(${selBranches.size} مختار)`, `(${selBranches.size} selected)`)}
            </span>
          )}
        </div>
      )}

      {picked.length > 0 && (
        <div className="card" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12, padding: "10px 14px" }}>
          <span style={{ fontWeight: 800 }}>{t(`محدد ${picked.length} فاتورة`, `${picked.length} selected`)}</span>
          <div style={{ flex: 1 }} />
          <button className="btn-primary" onClick={() => setBatch(picked)}><Icon name="whatsapp" size={16} /> {t("إرسال المحدد واتساب", "Send selected on WhatsApp")}</button>
          <button className="btn-ghost" onClick={() => setPicked([])}>{t("إلغاء التحديد", "Clear")}</button>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input type="checkbox" aria-label={t("تحديد الكل", "Select all")}
                  checked={invoices.length > 0 && invoices.every((i) => picked.includes(i._id))}
                  onChange={(e) => setPicked(e.target.checked ? invoices.map((i) => i._id) : [])} />
              </th>
              <th>{t("رقم", "No.")}</th><th>{t("العميل", "Customer")}</th><th>{t("الفرع", "Branch")}</th><th>{t("التاريخ", "Date")}</th>
              <th>{t("الأصناف", "Items")}</th><th>{t("الصافي", "Total")}</th><th>{t("الربح", "Profit")}</th><th>{t("الحالة", "Status")}</th><th>{t("واتساب", "WhatsApp")}</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv._id} style={{ cursor: "pointer" }} onClick={() => navigate(`/invoice/${inv._id}`)}>
                <td onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" aria-label={t("تحديد", "Select")} checked={picked.includes(inv._id)} onChange={() => togglePick(inv._id)} />
                </td>
                <td className="tabular" style={{ fontWeight: 700 }}>{inv.number}</td>
                <td style={{ fontWeight: 600 }}>{inv.customerName}</td>
                <td>{inv.branch ? <span className="pill badge-muted">{inv.branch}</span> : <span className="text-muted">—</span>}</td>
                <td>{formatDate(inv.date, lang)}</td>
                <td className="tabular">{inv.lines.length}</td>
                <td className="tabular" style={{ fontWeight: 800 }}>{money(inv.total, false)}</td>
                <td className="tabular text-accent">{money(inv.expectedProfit, false)}</td>
                <td>
                  <span className={"pill " + STATUS[inv.status][2]}>{t(STATUS[inv.status][0], STATUS[inv.status][1])}</span>
                  {inv.belowCost && <span title={t("بيع بأقل من التكلفة", "Below cost")} className="text-danger" style={{ marginInlineStart: 4, color: "var(--danger)" }}><Icon name="alert" size={13} /></span>}
                </td>
                <td>
                  <button className="btn-ghost" style={{ padding: "5px 10px", color: "#0a7c3f" }} disabled={!!sharingId}
                    title={t("إرسال PDF واتساب", "Send PDF on WhatsApp")}
                    onClick={(e) => { e.stopPropagation(); setSharingId(inv._id); }}>
                    {sharingId === inv._id ? "…" : <Icon name="whatsapp" size={16} />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {invoices.length === 0 && <Empty text={t("لا فواتير", "No invoices")} icon="invoice" />}
      </div>
      {batch && <InvoiceBatchShare ids={batch} onDone={() => { setBatch(null); setPicked([]); }} />}
      {sharingId && <InvoiceQuickShare id={sharingId} onDone={() => setSharingId(null)} />}
    </div>
  );
}
