import { CircleMinus, Plus, Send, ShoppingCart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, Select } from "@/ui-kit";
import type { ProgrammerAgentAssignment } from "@/services/programmerAgentAssignments";
import type { AgentOrderRequest, AgentOrderRequestStatus } from "@/types/agentPortal";
import type { Shop } from "@/types/settings";
import type { ShopProductItem } from "@/types/warehouses/warehouseProduct";
import { PrpServiceLoader } from "@/components/common/PrpServiceLoader";
import styles from "../ProgrammerPortal.module.css";

type ProgrammerShopOrdersSectionProps = {
  agents: ProgrammerAgentAssignment[];
  isLoadingShops: boolean;
  isComposerOpen: boolean;
  agentId: string;
  shopId: string;
  productId: string;
  shops: Shop[];
  products: ShopProductItem[];
  isLoadingProducts: boolean;
  cart: Record<number, number>;
  status: "All" | AgentOrderRequestStatus;
  counts: { Pending: number; Approved: number; Rejected: number };
  isLoadingRequests: boolean;
  requests: AgentOrderRequest[];
  totalItems: number;
  page: number;
  language: string;
  onToggleComposer: () => void;
  onAgentChange: (value: string) => void;
  onShopChange: (value: string) => void;
  onProductChange: (value: string) => void;
  onAddProduct: () => void;
  onCartChange: (updater: (cart: Record<number, number>) => Record<number, number>) => void;
  onSubmit: () => void;
  onStatusChange: (status: "All" | AgentOrderRequestStatus) => void;
  onPageChange: (page: number) => void;
};

export const ProgrammerShopOrdersSection = ({
  agents,
  isLoadingShops,
  isComposerOpen,
  agentId,
  shopId,
  productId,
  shops,
  products,
  isLoadingProducts,
  cart,
  status,
  counts,
  isLoadingRequests,
  requests,
  totalItems,
  page,
  language,
  onToggleComposer,
  onAgentChange,
  onShopChange,
  onProductChange,
  onAddProduct,
  onCartChange,
  onSubmit,
  onStatusChange,
  onPageChange,
}: ProgrammerShopOrdersSectionProps) => {
  const { t } = useTranslation();

  return (
    <div className={`${styles.agentsWorkspace} ${styles.orderAccent}`}>
      <article className={styles.panel}>
        <div className={styles.panelHeader}>
          <h3>{t("programmerPortal.agentOrders.title")}</h3>
          <Button className={styles.orderCreateButton} variant="primary" onClick={onToggleComposer} disabled={!agentId || isLoadingShops}>
            <ShoppingCart size={15} />{t(isComposerOpen ? "programmerPortal.agentOrders.cancelCreate" : "programmerPortal.agents.createOrder")}
          </Button>
        </div>
        {!agents.length && !isLoadingShops ? <div className={styles.emptyState}>{t("programmerPortal.agentOrders.noAssignedAgent")}</div> : (
          <>
            {isComposerOpen && (
              <div className={styles.orderComposer}>
                <div className={styles.formGrid}>
                  <Select label={t("programmerPortal.agents.list")} value={agentId} onChange={(event) => onAgentChange(event.target.value)}>
                    <option value="">{t("common.select")}</option>
                    {agents.filter((agent) => agent.isActive).map((agent) => <option key={agent.agentId} value={agent.agentId}>{`${agent.firstName ?? ""} ${agent.lastName ?? ""}`.trim()} · {agent.agentCode}</option>)}
                  </Select>
                  <Select label={t("programmerPortal.agentOrders.shop")} value={shopId} onChange={(event) => onShopChange(event.target.value)}>
                    <option value="">{t("common.select")}</option>
                    {shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.code}</option>)}
                  </Select>
                  <Select label={t("programmerPortal.agentOrders.product")} value={productId} onChange={(event) => onProductChange(event.target.value)} disabled={isLoadingProducts || !products.length} searchable>
                    <option value="">{t("common.select")}</option>
                    {products.filter((product) => product.quantity > 0).map((product) => {
                      const id = product.productId ?? product.product?.id;
                      if (id == null) return null;
                      return <option key={id} value={id}>{product.product?.name || product.product?.code || `#${id}`} · {t("programmerPortal.agentOrders.stock", { count: product.quantity })}</option>;
                    })}
                  </Select>
                  <div className={styles.actions}><Button variant="secondary" onClick={onAddProduct} disabled={!productId || isLoadingProducts}><Plus size={15} />{t("programmerPortal.agentOrders.addProduct")}</Button></div>
                </div>
                {isLoadingProducts && <p className={styles.vehicleLinkNotice}>{t("common.loading")}</p>}
                {Object.entries(cart).length > 0 && (
                  <div className={styles.orderCartList}>
                    {Object.entries(cart).map(([id, quantity]) => {
                      const product = products.find((item) => (item.productId ?? item.product?.id) === Number(id));
                      const name = product?.product?.name || product?.product?.code || `#${id}`;
                      return <div className={styles.orderCartRow} key={id}>
                        <span>{name}</span>
                        <div className={styles.orderCartQuantity}>
                          <button type="button" aria-label={t("programmerPortal.agentOrders.decreaseQuantity")} onClick={() => onCartChange((current) => { const next = { ...current }; if (next[Number(id)] <= 1) delete next[Number(id)]; else next[Number(id)] -= 1; return next; })}><CircleMinus size={16} /></button>
                          <strong>{quantity}</strong>
                          <button type="button" aria-label={t("programmerPortal.agentOrders.increaseQuantity")} onClick={() => onCartChange((current) => ({ ...current, [Number(id)]: Math.min((current[Number(id)] ?? 0) + 1, product?.quantity ?? 1) }))}><Plus size={16} /></button>
                        </div>
                      </div>;
                    })}
                    <Button variant="primary" onClick={onSubmit} disabled={!agentId || !shopId}><Send size={15} />{t("programmerPortal.agentOrders.submitOrder")}</Button>
                  </div>
                )}
                {!isLoadingProducts && shopId && !products.some((product) => product.quantity > 0) && <p className={styles.vehicleLinkNotice}>{t("programmerPortal.agentOrders.noProducts")}</p>}
              </div>
            )}
            <div className={styles.orderStatusTabs}>{(["All", "Pending", "Approved", "Rejected"] as const).map((item) => <button key={item} type="button" className={status === item ? styles.orderStatusActive : ""} onClick={() => onStatusChange(item)}>{t(`programmerPortal.agentOrders.statuses.${item}`)}</button>)}</div>
            <div className={styles.orderStats}>
              <div><span>{t("programmerPortal.agentOrders.pending")}</span><strong>{counts.Pending}</strong></div>
              <div><span>{t("programmerPortal.agentOrders.approved")}</span><strong>{counts.Approved}</strong></div>
              <div><span>{t("programmerPortal.agentOrders.rejected")}</span><strong>{counts.Rejected}</strong></div>
            </div>
            {isLoadingRequests ? <div className={styles.loadingCard}><PrpServiceLoader ariaLabel={t("common.loading")} /></div> : requests.length === 0 ? <div className={styles.emptyState}><ShoppingCart size={22} /><span>{t("programmerPortal.agentOrders.noOrders")}</span></div> : <div className={styles.orderRequestList}>{requests.map((order) => <article className={styles.orderRequestCard} key={order.id}>
              <div className={styles.orderRequestHeading}><div><strong>{order.agentName || order.agentCode}</strong><span>{new Date(order.requestedAt).toLocaleString(language)}</span></div><span className={order.status === "Approved" || order.status === 1 ? styles.statusApproved : order.status === "Rejected" || order.status === 2 ? styles.statusRejected : styles.statusPending}>{t(`programmerPortal.agentOrders.statuses.${typeof order.status === "number" ? ["Pending", "Approved", "Rejected"][order.status] : order.status}`)}</span></div>
              <div className={styles.agentCardMeta}><span>{t("programmerPortal.agentOrders.shop")}</span><strong>{order.shopId ?? "—"}</strong></div>
              <div className={styles.orderRequestItems}>{order.items.map((item) => <span key={item.productId}>{item.productName || item.productCode || `#${item.productId}`} × {item.quantity}</span>)}</div>
              {order.decisionNote && <p className={styles.agentNotes}>{t("programmerPortal.agentOrders.decisionNote")}: {order.decisionNote}</p>}
              {order.posSaleId && <div className={styles.agentCardMeta}><span>{t("programmerPortal.agentOrders.saleId")}</span><strong>{order.posSaleId}</strong></div>}
            </article>)}</div>}
            {totalItems > 50 && <div className={styles.orderPagination}><Button size="small" variant="secondary" disabled={page <= 1 || isLoadingRequests} onClick={() => onPageChange(page - 1)}>{t("programmerPortal.agentOrders.previous")}</Button><span>{t("programmerPortal.agentOrders.page", { page, total: Math.ceil(totalItems / 50) })}</span><Button size="small" variant="secondary" disabled={page >= Math.ceil(totalItems / 50) || isLoadingRequests} onClick={() => onPageChange(page + 1)}>{t("programmerPortal.agentOrders.next")}</Button></div>}
          </>
        )}
      </article>
    </div>
  );
};
