import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { RefreshCw, Send, Check, X, CheckCircle2, Clock3, XCircle, CircleDollarSign, Search, ChevronDown } from 'lucide-react';
import { programmerServiceOrdersService } from '@/services/programmerServiceOrders';
import type { ProgrammerServiceOrder, ProgrammerServicePayment, ProgrammerServicePaymentMethod } from '@/types/programmerServiceOrders';
import type { EcuProgrammerPricingDto, VehicleEcuServiceDto } from '@/types/ecu';
import { programmerAgentAssignmentsService } from '@/services/programmerAgentAssignments';
import type { ProgrammerAgentAssignment } from '@/services/programmerAgentAssignments';
import { PrpServiceLoader } from '@/components/common/PrpServiceLoader';

import styles from './ProgrammerServiceOrders.module.css';

type ProgrammerServiceOrderMode = 'programmer' | 'agent';
type ProgrammerServiceOrderView = 'default' | 'payments' | 'services' | 'prices' | 'orders' | 'earnings';

interface Props {
  mode: ProgrammerServiceOrderMode;
  view?: ProgrammerServiceOrderView;
  initialAgentId?: string;
  initialOrderId?: string;
  initialPaymentId?: string;
  notificationRefreshKey?: number;
  serviceCatalog?: VehicleEcuServiceDto[];
  pricingCatalog?: EcuProgrammerPricingDto[];
}

const PaymentMethod = { BankTransfer: 0, Cash: 1 } as const;

const money = (value: number | null | undefined) => {
  if (value == null) return 'AMD missing';
  return value.toFixed(2) + ' AMD';
};

const getPaymentStatusLabel = (status: number): string => {
  switch (status) {
    case 0: return 'Pending';
    case 1: return 'Confirmed';
    case 2: return 'Rejected';
    case 3: return 'Allocated';
    default: return 'Unknown';
  }
};

const getPaymentMethodLabel = (method: ProgrammerServicePaymentMethod): string => {
  return method === 0 ? 'Bank Transfer' : 'Cash';
};

const isPartiallyPaid = (order: ProgrammerServiceOrder): boolean => {
  return order.paidAmountAmd > 0 && order.balanceAmd > 0;
};

const isFullPayment = (order: ProgrammerServiceOrder, paymentAmount: number): boolean => {
  return Math.abs(paymentAmount - order.balanceAmd) < 0.01;
};

export const ProgrammerServiceOrders = ({
  mode = 'programmer',
  view = 'default',
  notificationRefreshKey,
  serviceCatalog = [],
  pricingCatalog = [],
}: Props) => {
  const { t } = useTranslation();

  const [orders, setOrders] = useState<ProgrammerServiceOrder[]>([]);
  const [payments, setPayments] = useState<ProgrammerServicePayment[]>([]);
  const [agents, setAgents] = useState<ProgrammerAgentAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Payment form state (agent mode only)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<ProgrammerServicePaymentMethod>(PaymentMethod.BankTransfer);
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [receiptReference, setReceiptReference] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [programmerOrderFilter, setProgrammerOrderFilter] = useState<'all' | 'new' | 'approved' | 'rejected'>('all');
  const [programmerOrderSearch, setProgrammerOrderSearch] = useState('');
  const [programmerOrderDateFrom, setProgrammerOrderDateFrom] = useState('');
  const [programmerOrderDateTo, setProgrammerOrderDateTo] = useState('');
  const [programmerOrderPage, setProgrammerOrderPage] = useState(1);
  const [expandedProgrammerOrderId, setExpandedProgrammerOrderId] = useState<string | null>(null);
  const [paymentTab, setPaymentTab] = useState<'submit' | 'history'>('submit');
  const [programmerPaymentTab, setProgrammerPaymentTab] = useState<'unpaid' | 'confirmed' | 'rejected'>('unpaid');

  const getOrderStatusLabel = (status: number): string => {
    switch (status) {
      case 0: return t('programmerServiceOrders.statusNew', { defaultValue: 'New' });
      case 1: return t('programmerServiceOrders.statusConfirmed', { defaultValue: 'Confirmed' });
      case 2: return t('programmerServiceOrders.statusInProgress', { defaultValue: 'In progress' });
      case 3: return t('programmerServiceOrders.statusCompleted', { defaultValue: 'Completed' });
      case 4: return t('programmerServiceOrders.statusCancelled', { defaultValue: 'Cancelled' });
      default: return t('programmerServiceOrders.statusUnknown', { defaultValue: 'Unknown' });
    }
  };

  const unpaidOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.agentId !== null &&
          order.balanceAmd > 0 &&
          order.status >= 1 &&
          order.status < 3 &&
          order.confirmedAt !== null
      ),
    [orders]
  );

  // Filter payments by status
  const pendingPayments = useMemo(
    () => payments.filter((p) => p.status === 0),
    [payments]
  );

  const confirmedPayments = useMemo(
    () => payments.filter((p) => p.status === 1),
    [payments]
  );

  const rejectedPayments = useMemo(
    () => payments.filter((p) => p.status === 2),
    [payments]
  );

  const agentNames = useMemo(
    () => new Map(agents.map((agent) => [agent.agentId, `${agent.firstName ?? ''} ${agent.lastName ?? ''}`.trim() || agent.agentCode])),
    [agents]
  );

  const serviceDetails = useMemo(
    () => new Map<number, VehicleEcuServiceDto | EcuProgrammerPricingDto>([
      ...serviceCatalog.map((service) => [service.id, service] as const),
      ...pricingCatalog.map((pricing) => [pricing.vehicleEcuServiceId, pricing] as const),
    ]),
    [pricingCatalog, serviceCatalog]
  );

  const programmerNames = useMemo(
    () => new Map(pricingCatalog.map((pricing) => [`${pricing.vehicleEcuServiceId}:${pricing.programmerUserId}`, pricing.programmerUsername])),
    [pricingCatalog]
  );

  const programmerUserNames = useMemo(
    () => new Map(pricingCatalog.map((pricing) => [pricing.programmerUserId, pricing.programmerUsername])),
    [pricingCatalog]
  );

  const getPaymentStatusIcon = (status: number) => {
    if (status === 0) return <Clock3 size={15} aria-hidden="true" />;
    if (status === 1) return <CheckCircle2 size={15} aria-hidden="true" />;
    if (status === 2) return <XCircle size={15} aria-hidden="true" />;
    return <CircleDollarSign size={15} aria-hidden="true" />;
  };

  const loadOrders = async () => {
    try {
      setIsLoading(true);
      setError(null);

      if (mode === 'agent') {
        // Agent: Load orders for payment submission
        const [data, paymentsData] = await Promise.all([
          programmerServiceOrdersService.getForAgent(),
          view === 'payments' ? programmerServiceOrdersService.getAgentPayments() : Promise.resolve([]),
        ]);
        setOrders(data.results);
        setPayments(paymentsData);
      } else {
        // Programmer: Load service orders and payments for confirmation/history
        const [ordersData, paymentsData, agentsData] = await Promise.all([
          programmerServiceOrdersService.getAllForProgrammer(),
          programmerServiceOrdersService.getForProgrammerPayments(),
          programmerAgentAssignmentsService.getMine(),
        ]);
        setOrders(ordersData);
        setPayments(paymentsData);
        setAgents(agentsData);
        const unpaidCount = ordersData.filter((order) => order.balanceAmd > 0 && order.status >= 1 && order.status < 3).length;
        setProgrammerPaymentTab(
          unpaidCount > 0 || paymentsData.some((payment) => payment.status === 0) ? 'unpaid' : paymentsData.some((payment) => payment.status === 1) ? 'confirmed' : 'rejected'
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load data';
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

    const handleOrderStatus = async (orderId: string, status: 1 | 4) => {
      try {
        setIsSubmitting(true);
        await programmerServiceOrdersService.updateStatus(orderId, status, status === 4 ? t('programmerServiceOrders.cancelledByProgrammer', { defaultValue: 'Cancelled by Programmer' }) : undefined);
        toast.success(t(status === 1 ? 'programmerServiceOrders.orderConfirmed' : 'programmerServiceOrders.orderRejected', {
          defaultValue: status === 1 ? 'Order confirmed' : 'Order rejected',
        }));
        await loadOrders();
      } catch (err) {
        const message = err instanceof Error ? err.message : t('programmerServiceOrders.orderStatusFailed', { defaultValue: 'Failed to update order status' });
        toast.error(message);
      } finally {
        setIsSubmitting(false);
      }
    };

   const handleSubmitPayment = async () => {
     try {
        if (!selectedOrderId) {
          toast.error(t('programmerServiceOrders.selectOrderValidation', { defaultValue: 'Please select an order' }));
         return;
       }
       if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
          toast.error(t('programmerServiceOrders.amountValidation', { defaultValue: 'Please enter a valid payment amount' }));
         return;
       }

       const selectedOrder = unpaidOrders.find(o => o.id === selectedOrderId);
        if (!selectedOrder || !selectedOrder.agentId || parseFloat(paymentAmount) > selectedOrder.balanceAmd) {
          toast.error(t('programmerServiceOrders.amountExceedsBalance', { defaultValue: 'Payment amount exceeds outstanding balance' }));
         return;
       }

       setIsSubmitting(true);

        if (mode === 'programmer') {
          await programmerServiceOrdersService.submitProgrammerPayment({
            amountAmd: parseFloat(paymentAmount),
            method: paymentMethod,
            paymentDate,
            receiptReference: receiptReference || null,
            comment: comment || null,
            agentId: selectedOrder.agentId,
            orderId: selectedOrder.id,
          });
        } else {
          await programmerServiceOrdersService.submitAgentPayment({
            amountAmd: parseFloat(paymentAmount),
            method: paymentMethod,
            paymentDate,
            receiptReference: receiptReference || null,
            comment: comment || null,
            orderId: selectedOrder.id,
            programmerUserId: selectedOrder.programmerUserId,
          });
        }

       const isFull = isFullPayment(selectedOrder, parseFloat(paymentAmount));
         if (isFull) {
           toast.success(t(mode === 'programmer' ? 'programmerServiceOrders.paymentSubmittedWaitingReview' : 'programmerServiceOrders.paymentSubmittedWaitingConfirmation', { defaultValue: mode === 'programmer' ? 'Payment registered and awaiting confirmation.' : 'Payment submitted! Awaiting programmer confirmation...' }));
        } else {
          toast.success(t('programmerServiceOrders.partialPaymentSubmitted', { defaultValue: 'Partial payment submitted! Remaining balance still due.' }));
        }
       setSelectedOrderId(null);
       setPaymentAmount('');
       setReceiptReference('');
       setComment('');
       await loadOrders();
     } catch (err) {
        const message = err instanceof Error ? err.message : t('programmerServiceOrders.paymentFailed', { defaultValue: 'Failed to submit payment' });
       toast.error(message);
     } finally {
       setIsSubmitting(false);
     }
   };

   const handleConfirmPayment = async (paymentId: string) => {
     try {
       setIsSubmitting(true);
       await programmerServiceOrdersService.confirmProgrammerPayment(paymentId);
        toast.success(t('programmerServiceOrders.paymentConfirmed', { defaultValue: 'Payment confirmed' }));
       await loadOrders();
     } catch (err) {
        const message = err instanceof Error ? err.message : t('programmerServiceOrders.paymentConfirmationFailed', { defaultValue: 'Failed to confirm payment' });
       toast.error(message);
     } finally {
       setIsSubmitting(false);
     }
   };

   const handleRejectPayment = async (paymentId: string) => {
      const reason = prompt(t('programmerServiceOrders.paymentRejectionReasonPrompt', { defaultValue: 'Enter a reason for rejecting this payment request.' }));
     if (!reason) {
       return;
     }

     try {
       setIsSubmitting(true);
       await programmerServiceOrdersService.rejectProgrammerPayment(paymentId, reason);
        toast.success(t('programmerServiceOrders.paymentRejected', { defaultValue: 'Payment rejected' }));
       await loadOrders();
     } catch (err) {
        const message = err instanceof Error ? err.message : t('programmerServiceOrders.paymentRejectionFailed', { defaultValue: 'Failed to reject payment' });
       toast.error(message);
     } finally {
       setIsSubmitting(false);
     }
   };

  const programmerOrderStats = useMemo(() => ({
    all: orders.length,
    new: orders.filter((order) => order.status === 0).length,
    approved: orders.filter((order) => order.status >= 1 && order.status < 4).length,
    rejected: orders.filter((order) => order.status === 4).length,
  }), [orders]);

  const filteredProgrammerOrders = useMemo(() => {
    const query = programmerOrderSearch.trim().toLocaleLowerCase();
    const from = programmerOrderDateFrom ? new Date(`${programmerOrderDateFrom}T00:00:00`) : null;
    const to = programmerOrderDateTo ? new Date(`${programmerOrderDateTo}T23:59:59.999`) : null;
    return orders.filter((order) => {
      const service = serviceDetails.get(order.vehicleEcuServiceId);
      const serviceName = order.serviceName || service?.serviceName || '';
      const vehicleName = order.vehicleName || service?.vehicleName || '';
      const ecuName = order.ecuName || (service ? `${service.ecuManufacturer} ${service.ecuModel}` : '');
      const programmerName = order.programmerName || programmerNames.get(`${order.vehicleEcuServiceId}:${order.programmerUserId}`) || t('programmerServiceOrders.unknownProgrammer', { defaultValue: 'Programmer not specified' });
      const searchable = `${serviceName} ${vehicleName} ${ecuName} ${programmerName}`.toLocaleLowerCase();
      const createdAt = new Date(order.createdAt);
      const matchesStatus = programmerOrderFilter === 'all'
        || (programmerOrderFilter === 'new' && order.status === 0)
        || (programmerOrderFilter === 'approved' && order.status >= 1 && order.status < 4)
        || (programmerOrderFilter === 'rejected' && order.status === 4);
      return matchesStatus && (!query || searchable.includes(query)) && (!from || createdAt >= from) && (!to || createdAt <= to);
    });
  }, [orders, programmerOrderDateFrom, programmerOrderDateTo, programmerOrderFilter, programmerOrderSearch, programmerNames, serviceDetails]);

  const programmerOrderPageSize = 10;
  const programmerOrderPageCount = Math.max(1, Math.ceil(filteredProgrammerOrders.length / programmerOrderPageSize));
  const visibleProgrammerOrders = filteredProgrammerOrders.slice((programmerOrderPage - 1) * programmerOrderPageSize, programmerOrderPage * programmerOrderPageSize);

  useEffect(() => {
    setProgrammerOrderPage(1);
  }, [programmerOrderDateFrom, programmerOrderDateTo, programmerOrderFilter, programmerOrderSearch]);

  useEffect(() => {
    void loadOrders();
  }, [notificationRefreshKey]);

  if (isLoading) {
     return <PrpServiceLoader ariaLabel={t('common.loading')} />;
  }

  // AGENT MODE: Payment Submission Form
  if (mode === 'agent') {
    if (view === 'orders') {
      return (
        <div className={`${styles.container} ${styles.agentTheme}`}>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <h3>{t('programmerServiceOrders.serviceOrders', { defaultValue: 'Service Orders' })}</h3>
              <button type="button" className={styles.iconButton} onClick={() => void loadOrders()}>
                <RefreshCw size={17} />
              </button>
            </div>
            <div className={styles.orderList}>
              {orders.map((order) => (
                <article className={styles.orderCard} key={order.id}>
                  {(() => {
                    const service = serviceDetails.get(order.vehicleEcuServiceId);
                    const serviceName = order.serviceName || service?.serviceName || t('programmerServiceOrders.unknownService', { defaultValue: 'Unknown service' });
                    const programmerName = order.programmerName || programmerNames.get(`${order.vehicleEcuServiceId}:${order.programmerUserId}`) || t('programmerServiceOrders.unknownProgrammer', { defaultValue: 'Programmer not specified' });
                    return (
                      <>
                  <div className={styles.orderHeading}>
                    <strong>{serviceName}</strong>
                    <span className={styles.status}>{getOrderStatusLabel(order.status)}</span>
                  </div>
                  <div className={styles.orderMeta}>
                    <span>{t('programmerServiceOrders.programmer', { defaultValue: 'Programmer' })}: <strong>{programmerName}</strong></span>
                    <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString()}</time>
                  </div>
                  <div className={styles.orderDetails}>
                    <div><dt>{t('programmerServiceOrders.service', { defaultValue: 'Service' })}</dt><dd>{serviceName}</dd></div>
                     <div><dt>{t('programmerServiceOrders.vehicle', { defaultValue: 'Vehicle' })}</dt><dd>{order.vehicleName || service?.vehicleName || '—'}</dd></div>
                     <div><dt>{t('programmerServiceOrders.ecu', { defaultValue: 'ECU' })}</dt><dd>{order.ecuName || (service ? `${service.ecuManufacturer} ${service.ecuModel}` : '—')}</dd></div>
                    <div><dt>{t('programmerServiceOrders.programmerPrice', { defaultValue: 'Programmer price' })}</dt><dd>{money(order.programmerPriceSnapshot)}</dd></div>
                    <div><dt>{t('programmerServiceOrders.agentPrice', { defaultValue: 'Agent selling price' })}</dt><dd>{money(order.sellingPriceSnapshot)}</dd></div>
                    <div><dt>{t('programmerServiceOrders.balance', { defaultValue: 'Balance' })}</dt><dd>{money(order.balanceAmd)}</dd></div>
                  </div>
                      </>
                    );
                  })()}
                </article>
              ))}
              {!orders.length && <p className={styles.emptyState}>{t('programmerServiceOrders.noOrders', { defaultValue: 'No orders.' })}</p>}
            </div>
          </section>
        </div>
      );
    }

    return (
      <div className={`${styles.container} ${styles.agentTheme}`}>
        {error && <p className={styles.error} role="alert">{error}</p>}

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <h3>{t('programmerServiceOrders.submitPayment', { defaultValue: 'Submit Payment' })}</h3>
            <button type="button" className={styles.iconButton} onClick={() => void loadOrders()}>
              <RefreshCw size={17} />
            </button>
          </div>

          {view === 'payments' && (
            <div className={styles.paymentTabs} role="tablist">
              <button type="button" className={paymentTab === 'submit' ? styles.paymentTabActive : styles.paymentTab} onClick={() => setPaymentTab('submit')}>
                {t('programmerServiceOrders.submitPayment', { defaultValue: 'Submit payment' })}
              </button>
              <button type="button" className={paymentTab === 'history' ? styles.paymentTabActive : styles.paymentTab} onClick={() => setPaymentTab('history')}>
                {t('programmerServiceOrders.paymentHistory', { defaultValue: 'Payment history' })}<span>{payments.length}</span>
              </button>
            </div>
          )}

          {view === 'payments' && paymentTab === 'history' ? (
            <div className={styles.paymentHistoryList}>
              {payments.map((payment) => (
                <article className={styles.orderCard} key={payment.id}>
                  <div className={styles.paymentCardHeader}>
                    <div>
                      <strong>{money(payment.amountAmd)}</strong>
                      <div className={styles.muted}>{payment.method === 0 ? t('programmerServiceOrders.bankTransfer') : t('programmerServiceOrders.cash')}</div>
                    </div>
                    <span className={styles.paymentStatus} data-payment-status={payment.status}>
                      {getPaymentStatusIcon(payment.status)}
                      <span>{payment.status === 0 ? t('programmerServiceOrders.pending', { defaultValue: 'Pending' }) : payment.status === 1 ? t('programmerServiceOrders.confirmed', { defaultValue: 'Confirmed' }) : payment.status === 2 ? t('programmerServiceOrders.rejected', { defaultValue: 'Rejected' }) : t('programmerServiceOrders.allocated', { defaultValue: 'Allocated' })}</span>
                    </span>
                  </div>
                  <div className={styles.paymentCardDetails}>
                    <div><strong>{t('programmerServiceOrders.programmer', { defaultValue: 'Programmer' })}:</strong> {programmerUserNames.get(payment.programmerUserId) ?? payment.programmerUserId}</div>
                    <div><strong>{t('programmerServiceOrders.paymentDate')}:</strong> {new Date(payment.paymentDate).toLocaleDateString()}</div>
                    {payment.receiptReference && <div><strong>{t('programmerServiceOrders.receiptReference')}:</strong> {payment.receiptReference}</div>}
                    {payment.decisionReason && <div><strong>{t('programmerServiceOrders.reason', { defaultValue: 'Reason' })}:</strong> {payment.decisionReason}</div>}
                  </div>
                </article>
              ))}
              {!payments.length && <p className={styles.emptyState}>{t('programmerServiceOrders.noPaymentHistory', { defaultValue: 'No payment history.' })}</p>}
            </div>
          ) : (
          <div className={styles.panelContent}>
             <div className={styles.paymentWorkspace}>
             <div className={styles.paymentOrderPicker}>
               <div className={styles.paymentOrderPickerHeader}>
                 <div>
                   <span className={styles.paymentEyebrow}>{t('programmerServiceOrders.selectOrder')}</span>
                   <h4>{t('programmerServiceOrders.chooseOrderTitle', { defaultValue: 'Choose an order to pay' })}</h4>
                 </div>
                 <span className={styles.paymentOrderCount}>{unpaidOrders.length}</span>
               </div>
               {unpaidOrders.length > 0 ? (
                 <div className={styles.paymentOrderGrid}>
                   {unpaidOrders.map((order) => {
                     const service = serviceDetails.get(order.vehicleEcuServiceId);
                     const serviceName = order.serviceName || service?.serviceName || t('programmerServiceOrders.unknownService', { defaultValue: 'Unknown service' });
                     const vehicleName = order.vehicleName || service?.vehicleName || t('programmerServiceOrders.unknownVehicle', { defaultValue: 'Unknown vehicle' });
                     const ecuName = order.ecuName || (service ? `${service.ecuManufacturer} ${service.ecuModel}` : t('programmerServiceOrders.unknownEcu', { defaultValue: 'Unknown ECU' }));
                     const programmerName = order.programmerName || programmerNames.get(`${order.vehicleEcuServiceId}:${order.programmerUserId}`) || t('programmerServiceOrders.unknownProgrammer', { defaultValue: 'Programmer not specified' });
                     const isSelected = selectedOrderId === order.id;
                      const hasPartialPayment = isPartiallyPaid(order);
                     return (
                        <article key={order.id} className={`${styles.paymentOrderCard} ${isSelected ? styles.paymentOrderCardSelected : ''}`}>
                          <button type="button" className={styles.paymentOrderCardSummary} onClick={() => { setSelectedOrderId(isSelected ? null : order.id); setPaymentAmount(''); }} aria-pressed={isSelected}>
                            <span className={styles.paymentOrderCardTopline}><strong>{serviceName}</strong><span>#{order.id.slice(0, 8)}</span></span>
                            <span className={styles.paymentOrderCardVehicle}>{vehicleName}</span>
                            <span className={styles.paymentOrderCardEcu}>{ecuName}</span>
                            {hasPartialPayment && <span style={{ fontSize: '0.85em', color: '#ff9800', display: 'block', margin: '4px 0' }}>💰 {t('programmerServiceOrders.paid', { defaultValue: 'Paid' })}: <strong>{money(order.paidAmountAmd)}</strong> | {t('programmerServiceOrders.remaining', { defaultValue: 'Remaining' })}: <strong>{money(order.balanceAmd)}</strong></span>}
                             <span className={styles.paymentOrderCardProgrammer}>{t('programmerServiceOrders.programmer', { defaultValue: 'Programmer' })}: {programmerName}</span>
                            <span className={styles.paymentOrderCardFooter}><span>{t('programmerServiceOrders.balanceDue')}: <strong>{money(order.balanceAmd)}</strong></span><span>{new Date(order.createdAt).toLocaleDateString()}</span></span>
                          </button>
                        </article>
                     );
                   })}
                 </div>
               ) : (
                 <p className={styles.emptyState}>{t('programmerServiceOrders.noUnpaidOrders', { defaultValue: 'No unpaid orders.' })}</p>
               )}
             </div>

              {selectedOrderId && (
                <div className={styles.paymentModalOverlay} role="presentation" onMouseDown={() => setSelectedOrderId(null)}>
                <aside className={styles.paymentForm} aria-label={t('programmerServiceOrders.paymentDetails', { defaultValue: 'Payment details' })} onMouseDown={(event) => event.stopPropagation()}>
                 <div className={styles.paymentFormHeader}>
                   <div>
                     <span className={styles.paymentEyebrow}>{t('programmerServiceOrders.paymentDetails', { defaultValue: 'Payment details' })}</span>
                     <h4>{t('programmerServiceOrders.readyToPay', { defaultValue: 'Ready to submit payment' })}</h4>
                   </div>
                   <button type="button" className={styles.paymentCloseButton} onClick={() => { setSelectedOrderId(null); setPaymentAmount(''); }} aria-label={t('programmerServiceOrders.cancel', { defaultValue: 'Cancel' })}>
                     <X size={17} />
                   </button>
                 </div>
                  <div className={styles.paymentModalGrid}>
                   <div className={styles.paymentModalSummary}>
                   <div className={styles.formGroup}>
                    <label>{t('programmerServiceOrders.orderDetails')}</label>
                    <div className={styles.orderDetails}>
                      {(() => {
                        const order = unpaidOrders.find(o => o.id === selectedOrderId);
                        if (!order) return null;
                        const service = serviceDetails.get(order.vehicleEcuServiceId);
                        const serviceName = order.serviceName || service?.serviceName || t('programmerServiceOrders.unknownService', { defaultValue: 'Unknown service' });
                        const vehicleName = order.vehicleName || service?.vehicleName || t('programmerServiceOrders.unknownVehicle', { defaultValue: 'Unknown vehicle' });
                        const ecuName = order.ecuName || (service ? `${service.ecuManufacturer} ${service.ecuModel}` : t('programmerServiceOrders.unknownEcu', { defaultValue: 'Unknown ECU' }));
                        const programmerName = order.programmerName || programmerNames.get(`${order.vehicleEcuServiceId}:${order.programmerUserId}`) || t('programmerServiceOrders.unknownProgrammer', { defaultValue: 'Programmer not specified' });
                        return (
                          <>
                            <div><strong>{t('programmerServiceOrders.orderId', { defaultValue: 'Order' })}:</strong> #{order.id.slice(0, 8)}</div>
                            <div><strong>{t('programmerServiceOrders.service')}:</strong> {serviceName}</div>
                            <div><strong>{t('programmerServiceOrders.vehicle')}:</strong> {vehicleName}</div>
                            <div><strong>{t('programmerServiceOrders.ecu')}:</strong> {ecuName}</div>
                            <div><strong>{t('programmerServiceOrders.vinCode', { defaultValue: 'VIN code' })}:</strong> {order.vinCode || '—'}</div>
                            <div><strong>{t('programmerServiceOrders.programmer', { defaultValue: 'Programmer' })}:</strong> {programmerName}</div>
                            <div><strong>{t('programmerServiceOrders.createdDate', { defaultValue: 'Created date' })}:</strong> {new Date(order.createdAt).toLocaleDateString()}</div>
                            <div><strong>{t('programmerServiceOrders.programmerPrice')}:</strong> {money(order.programmerPriceSnapshot)}</div>
                            <div><strong>{t('programmerServiceOrders.agentPrice')}:</strong> {money(order.sellingPriceSnapshot)}</div>
                            <div><strong>{t('programmerServiceOrders.balanceDue')}:</strong> {money(order.balanceAmd)}</div>
                          </>
                        );
                      })()}
                    </div>
                   </div>
                   </div>
                   <div className={styles.paymentModalFields}>
                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label htmlFor="payment-amount">{t('programmerServiceOrders.paymentAmount')}</label>
                      <input
                        id="payment-amount"
                        type="number"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        placeholder="0.00"
                        step="0.01"
                        min="0"
                        max={unpaidOrders.find(o => o.id === selectedOrderId)?.balanceAmd || 0}
                        className={styles.formInput}
                      />
                     <div className={styles.quickPaymentAmounts}>
                       {[25, 50].map((percent) => (
                         <button key={percent} type="button" onClick={() => {
                           const balance = unpaidOrders.find((order) => order.id === selectedOrderId)?.balanceAmd || 0;
                           setPaymentAmount((balance * percent / 100).toFixed(2));
                         }}>
                           {percent}%
                         </button>
                       ))}
                       <button type="button" onClick={() => setPaymentAmount(String(unpaidOrders.find((order) => order.id === selectedOrderId)?.balanceAmd || 0))}>
                         {t('programmerServiceOrders.fullAmount', { defaultValue: 'Full amount' })}
                       </button>
                     </div>
                    </div>
                  </div>

                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label htmlFor="payment-method">{t('programmerServiceOrders.paymentMethod')}</label>
                      <select
                        id="payment-method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(Number(e.target.value) as ProgrammerServicePaymentMethod)}
                        className={styles.formInput}
                      >
                        <option value={PaymentMethod.BankTransfer}>{t('programmerServiceOrders.bankTransfer')}</option>
                        <option value={PaymentMethod.Cash}>{t('programmerServiceOrders.cash')}</option>
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="payment-date">{t('programmerServiceOrders.paymentDate')}</label>
                      <input
                        id="payment-date"
                        type="date"
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        className={styles.formInput}
                      />
                    </div>
                  </div>

                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label htmlFor="receipt-reference">{t('programmerServiceOrders.receiptReference')}</label>
                      <input
                        id="receipt-reference"
                        type="text"
                        value={receiptReference}
                        onChange={(e) => setReceiptReference(e.target.value)}
                        placeholder={t('programmerServiceOrders.receiptPlaceholder')}
                        className={styles.formInput}
                      />
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label htmlFor="comment">{t('programmerServiceOrders.comment')}</label>
                    <textarea
                      id="comment"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t('programmerServiceOrders.commentPlaceholder')}
                      className={styles.formInput}
                      rows={3}
                    />
                  </div>

                  <div className={styles.formActions}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(null);
                        setPaymentAmount('');
                        setReceiptReference('');
                        setComment('');
                      }}
                      className={styles.buttonSecondary}
                    >
                      {t('programmerServiceOrders.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSubmitPayment()}
                      disabled={isSubmitting || !paymentAmount}
                      className={styles.buttonPrimary}
                    >
                      <Send size={16} />
                      {isSubmitting ? t('programmerServiceOrders.submitting') : t('programmerServiceOrders.submit')}
                    </button>
                  </div>
                  </div>
                  </div>
               </aside>
                </div>
             )}
             </div>
          </div>
          )}
        </section>
      </div>
    );
  }

  // PROGRAMMER MODE: Service Orders and Payment Confirmation/History
  return (
    <div className={`${styles.container} ${styles.programmerTheme}`}>
      {error && <p className={styles.error} role="alert">{error}</p>}

      {view === 'payments' ? (
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <h3>{t('programmerServiceOrders.receivedPayments', { defaultValue: 'Received Payments' })}</h3>
            <button type="button" className={styles.iconButton} onClick={() => void loadOrders()}>
              <RefreshCw size={17} />
            </button>
          </div>

          <div className={styles.orderTabs} role="tablist" aria-label={t('programmerServiceOrders.paymentTabsLabel', { defaultValue: 'Payment sections' })}>
            <button type="button" role="tab" aria-selected={programmerPaymentTab === 'unpaid'} className={programmerPaymentTab === 'unpaid' ? styles.orderTabActive : styles.orderTab} onClick={() => setProgrammerPaymentTab('unpaid')}>
              <CircleDollarSign size={16} aria-hidden="true" />
              {t('programmerServiceOrders.unpaidOrders', { defaultValue: 'Unpaid agent orders' })}<span>{unpaidOrders.length + pendingPayments.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={programmerPaymentTab === 'confirmed'} className={programmerPaymentTab === 'confirmed' ? styles.orderTabActive : styles.orderTab} onClick={() => setProgrammerPaymentTab('confirmed')}>
              <CheckCircle2 size={16} aria-hidden="true" />
              {t('programmerServiceOrders.confirmed', { defaultValue: 'Confirmed' })}<span>{confirmedPayments.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={programmerPaymentTab === 'rejected'} className={programmerPaymentTab === 'rejected' ? styles.orderTabActive : styles.orderTab} onClick={() => setProgrammerPaymentTab('rejected')}>
              <XCircle size={16} aria-hidden="true" />
              {t('programmerServiceOrders.rejected', { defaultValue: 'Rejected' })}<span>{rejectedPayments.length}</span>
            </button>
          </div>

          {programmerPaymentTab === 'unpaid' && (
            <div className={styles.programmerPaymentComposer}>
              <div className={styles.paymentCardHeader}>
                <div>
                  <span className={styles.paymentEyebrow}>{t('programmerServiceOrders.registerPayment', { defaultValue: 'Register payment' })}</span>
                  <strong>{t('programmerServiceOrders.paymentMustBeConfirmed', { defaultValue: 'The payment will remain pending until you confirm it.' })}</strong>
                </div>
              </div>
              <div className={styles.paymentComposerGrid}>
                <label className={styles.formGroup}>
                  <span>{t('programmerServiceOrders.selectOrder', { defaultValue: 'Select order' })}</span>
                  <select className={styles.formInput} value={selectedOrderId ?? ''} onChange={(event) => setSelectedOrderId(event.target.value || null)}>
                    <option value="">{t('programmerServiceOrders.selectOrder', { defaultValue: 'Select order' })}</option>
                    {unpaidOrders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {(order.serviceName || t('programmerServiceOrders.unknownService', { defaultValue: 'ECU service' }))} · {order.agentName || order.agentCode || order.agentId} · {money(order.balanceAmd)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.formGroup}>
                  <span>{t('programmerServiceOrders.paymentAmount', { defaultValue: 'Payment amount' })}</span>
                  <input className={styles.formInput} type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} />
                </label>
                <label className={styles.formGroup}>
                  <span>{t('programmerServiceOrders.paymentMethod', { defaultValue: 'Payment method' })}</span>
                  <select className={styles.formInput} value={paymentMethod} onChange={(event) => setPaymentMethod(Number(event.target.value) as ProgrammerServicePaymentMethod)}>
                    <option value={PaymentMethod.BankTransfer}>{t('programmerServiceOrders.bankTransfer', { defaultValue: 'Bank transfer' })}</option>
                    <option value={PaymentMethod.Cash}>{t('programmerServiceOrders.cash', { defaultValue: 'Cash' })}</option>
                  </select>
                </label>
                <label className={styles.formGroup}>
                  <span>{t('programmerServiceOrders.paymentDate', { defaultValue: 'Payment date' })}</span>
                  <input className={styles.formInput} type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} />
                </label>
                <label className={styles.formGroup}>
                  <span>{t('programmerServiceOrders.receiptReference', { defaultValue: 'Receipt reference' })}</span>
                  <input className={styles.formInput} value={receiptReference} onChange={(event) => setReceiptReference(event.target.value)} />
                </label>
                <label className={styles.formGroup}>
                  <span>{t('programmerServiceOrders.comment', { defaultValue: 'Comment' })}</span>
                  <input className={styles.formInput} value={comment} onChange={(event) => setComment(event.target.value)} />
                </label>
              </div>
              <button type="button" className={styles.buttonPrimary} onClick={() => void handleSubmitPayment()} disabled={isSubmitting || !selectedOrderId || !paymentAmount}>
                <Send size={16} />
                {t('programmerServiceOrders.registerPayment', { defaultValue: 'Register payment' })}
              </button>
            </div>
          )}

          <div className={styles.panelContent}>
            {programmerPaymentTab === 'unpaid' && unpaidOrders.length > 0 && (
              <div className={`${styles.paymentGroup} ${styles.unpaidPaymentGroup}`}>
                <h4 className={styles.paymentGroupTitle}>
                  <CircleDollarSign size={17} aria-hidden="true" />
                  {t('programmerServiceOrders.unpaidOrders', { defaultValue: 'Unpaid agent orders' })} ({unpaidOrders.length})
                </h4>
                <div className={styles.orderList}>
                  {unpaidOrders.map((order) => {
                    const service = serviceDetails.get(order.vehicleEcuServiceId);
                    const serviceName = order.serviceName || service?.serviceName || t('programmerServiceOrders.unknownService', { defaultValue: 'Unknown service' });
                    return (
                      <article className={styles.orderCard} key={order.id}>
                        <div className={styles.paymentCardHeader}>
                          <div>
                            <strong>{serviceName}</strong>
                            <div className={styles.paymentAgent}>
                              <strong>{t('programmerServiceOrders.agent', { defaultValue: 'Agent' })}:</strong>{' '}
                               {order.agentName || order.agentCode || order.agentId || '—'}
                            </div>
                          </div>
                          <span className={styles.status}>
                            {getOrderStatusLabel(order.status)}
                          </span>
                        </div>
                        <div className={styles.paymentCardDetails}>
                          <div><strong>{t('programmerServiceOrders.date', { defaultValue: 'Date' })}:</strong> {new Date(order.createdAt).toLocaleDateString()}</div>
                           <div><strong>{t('programmerServiceOrders.vinCode', { defaultValue: 'VIN code' })}:</strong> {order.vinCode || '—'}</div>
                          <div><strong>{t('programmerServiceOrders.programmerPrice', { defaultValue: 'Programmer price' })}:</strong> {money(order.programmerPriceSnapshot)}</div>
                          <div><strong>{t('programmerServiceOrders.paid', { defaultValue: 'Paid' })}:</strong> {money(order.paidAmountAmd)}</div>
                          <div><strong>{t('programmerServiceOrders.balanceDue', { defaultValue: 'Outstanding balance' })}:</strong> {money(order.balanceAmd)}</div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PENDING PAYMENTS */}
            {programmerPaymentTab === 'unpaid' && pendingPayments.length > 0 && (
              <div className={`${styles.paymentGroup} ${styles.pendingPaymentGroup}`}>
                <h4 className={styles.paymentGroupTitle}>
                  ⏳ {t('programmerServiceOrders.pending', { defaultValue: 'Pending' })} ({pendingPayments.length})
                </h4>
                <div className={styles.orderList}>
                  {pendingPayments.map((payment) => (
                    <article className={styles.orderCard} key={payment.id}>
                      <div className={styles.paymentCardHeader}>
                        <div>
                          <strong>{money(payment.amountAmd)}</strong>
                           <div className={styles.muted}>{getPaymentMethodLabel(payment.method)}</div>
                           <div className={styles.paymentAgent}><strong>{t('programmerServiceOrders.agent', { defaultValue: 'Agent' })}:</strong> {agentNames.get(payment.agentId ?? '') ?? payment.agentId ?? t('programmerPortal.customerOrders.customer', { defaultValue: 'Customer' })}</div>
                        </div>
                        <span className={styles.status} data-payment-status={payment.status}>
                          {getPaymentStatusLabel(payment.status)}
                        </span>
                      </div>
                      <div className={styles.paymentCardDetails}>
                        <div><strong>{t('programmerServiceOrders.date', { defaultValue: 'Date' })}:</strong> <strong>{new Date(payment.paymentDate).toLocaleDateString()}</strong></div>
                        {payment.receiptReference && <div><strong>{t('programmerServiceOrders.receiptReference', { defaultValue: 'Receipt' })}:</strong> {payment.receiptReference}</div>}
                        {payment.comment && <div><strong>{t('programmerServiceOrders.comment', { defaultValue: 'Comment' })}:</strong> {payment.comment}</div>}
                      </div>
                      <div className={styles.paymentCardActions}>
                        <button
                          type="button"
                          onClick={() => void handleConfirmPayment(payment.id)}
                          disabled={isSubmitting}
                          className={styles.buttonPrimary}
                        >
                          <Check size={16} />
                          {t('programmerServiceOrders.confirm', { defaultValue: 'Confirm' })}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRejectPayment(payment.id)}
                          disabled={isSubmitting}
                          className={styles.rejectButton}
                        >
                          <X size={16} />
                          {t('programmerServiceOrders.reject', { defaultValue: 'Reject' })}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* CONFIRMED PAYMENTS */}
            {programmerPaymentTab === 'confirmed' && confirmedPayments.length > 0 && (
              <div className={`${styles.paymentGroup} ${styles.confirmedPaymentGroup}`}>
                <h4 className={styles.paymentGroupTitle}>
                  ✅ {t('programmerServiceOrders.confirmed', { defaultValue: 'Confirmed' })} ({confirmedPayments.length})
                </h4>
                <div className={styles.orderList}>
                  {confirmedPayments.map((payment) => (
                    <article className={styles.orderCard} key={payment.id}>
                      <div className={styles.paymentCardHeader}>
                        <div>
                          <strong>{money(payment.amountAmd)}</strong>
                           <div className={styles.muted}>{getPaymentMethodLabel(payment.method)}</div>
                           <div className={styles.paymentAgent}><strong>{t('programmerServiceOrders.agent', { defaultValue: 'Agent' })}:</strong> {agentNames.get(payment.agentId ?? '') ?? payment.agentId ?? t('programmerPortal.customerOrders.customer', { defaultValue: 'Customer' })}</div>
                        </div>
                        <span className={styles.status} data-payment-status={payment.status}>
                          {getPaymentStatusLabel(payment.status)}
                        </span>
                      </div>
                      <div className={styles.paymentCardDetails}>
                        <div><strong>{t('programmerServiceOrders.date', { defaultValue: 'Date' })}:</strong> <strong>{new Date(payment.paymentDate).toLocaleDateString()}</strong></div>
                        {payment.receiptReference && <div><strong>{t('programmerServiceOrders.receiptReference', { defaultValue: 'Receipt' })}:</strong> {payment.receiptReference}</div>}
                        {payment.comment && <div><strong>{t('programmerServiceOrders.comment', { defaultValue: 'Comment' })}:</strong> {payment.comment}</div>}
                        {payment.allocatedAmountAmd > 0 && (
                          <div><strong>{t('programmerServiceOrders.allocated', { defaultValue: 'Allocated' })}:</strong> {money(payment.allocatedAmountAmd)}</div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* REJECTED PAYMENTS */}
            {programmerPaymentTab === 'rejected' && rejectedPayments.length > 0 && (
              <div className={`${styles.paymentGroup} ${styles.rejectedPaymentGroup}`}>
                <h4 className={styles.paymentGroupTitle}>
                  ❌ {t('programmerServiceOrders.rejected', { defaultValue: 'Rejected' })} ({rejectedPayments.length})
                </h4>
                <div className={styles.orderList}>
                  {rejectedPayments.map((payment) => (
                    <article className={styles.orderCard} key={payment.id}>
                      <div className={styles.paymentCardHeader}>
                        <div>
                          <strong>{money(payment.amountAmd)}</strong>
                           <div className={styles.muted}>{getPaymentMethodLabel(payment.method)}</div>
                           <div className={styles.paymentAgent}><strong>{t('programmerServiceOrders.agent', { defaultValue: 'Agent' })}:</strong> {agentNames.get(payment.agentId ?? '') ?? payment.agentId ?? t('programmerPortal.customerOrders.customer', { defaultValue: 'Customer' })}</div>
                        </div>
                        <span className={styles.status} data-payment-status={payment.status}>
                          {getPaymentStatusLabel(payment.status)}
                        </span>
                      </div>
                      <div className={styles.paymentCardDetails}>
                        <div><strong>{t('programmerServiceOrders.date', { defaultValue: 'Date' })}:</strong> <strong>{new Date(payment.paymentDate).toLocaleDateString()}</strong></div>
                        {payment.receiptReference && <div><strong>{t('programmerServiceOrders.receiptReference', { defaultValue: 'Receipt' })}:</strong> {payment.receiptReference}</div>}
                        {payment.decisionReason && <div><strong>{t('programmerServiceOrders.reason', { defaultValue: 'Reason' })}:</strong> {payment.decisionReason}</div>}
                        {payment.comment && <div><strong>{t('programmerServiceOrders.comment', { defaultValue: 'Comment' })}:</strong> {payment.comment}</div>}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* NO PAYMENTS */}
            {((programmerPaymentTab === 'unpaid' && unpaidOrders.length === 0 && pendingPayments.length === 0) || (programmerPaymentTab === 'confirmed' && confirmedPayments.length === 0) || (programmerPaymentTab === 'rejected' && rejectedPayments.length === 0)) && (
              <p className={styles.emptyState}>{t('programmerServiceOrders.noPaymentsInSection', { defaultValue: 'There are no records in this section.' })}</p>
            )}
          </div>
        </section>
      ) : (
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <h3>{t('programmerServiceOrders.serviceOrders', { defaultValue: 'Service Orders' })}</h3>
            <button type="button" className={styles.iconButton} onClick={() => void loadOrders()}>
              <RefreshCw size={17} />
            </button>
          </div>

          <div className={styles.orderSummaryGrid}>
            <article><span>{t('programmerServiceOrders.totalOrders', { defaultValue: 'Total' })}</span><strong>{programmerOrderStats.all}</strong></article>
            <article><span>{t('programmerServiceOrders.newOrders', { defaultValue: 'New' })}</span><strong>{programmerOrderStats.new}</strong></article>
            <article><span>{t('programmerServiceOrders.approvedOrders', { defaultValue: 'Approved' })}</span><strong>{programmerOrderStats.approved}</strong></article>
            <article><span>{t('programmerServiceOrders.rejectedOrders', { defaultValue: 'Rejected' })}</span><strong>{programmerOrderStats.rejected}</strong></article>
          </div>

          <div className={styles.orderManagementToolbar}>
            <label className={styles.orderSearchField}>
              <span>{t('programmerServiceOrders.searchOrders', { defaultValue: 'Search orders' })}</span>
              <div><Search size={16} aria-hidden="true" /><input value={programmerOrderSearch} onChange={(event) => setProgrammerOrderSearch(event.target.value)} placeholder={t('programmerServiceOrders.searchOrdersPlaceholder', { defaultValue: 'Vehicle, ECU, service or programmer' })} /></div>
            </label>
            <label className={styles.orderDateField}><span>{t('programmerServiceOrders.fromDate', { defaultValue: 'From' })}</span><input type="date" value={programmerOrderDateFrom} onChange={(event) => setProgrammerOrderDateFrom(event.target.value)} /></label>
            <label className={styles.orderDateField}><span>{t('programmerServiceOrders.toDate', { defaultValue: 'To' })}</span><input type="date" value={programmerOrderDateTo} onChange={(event) => setProgrammerOrderDateTo(event.target.value)} /></label>
            <button type="button" className={styles.clearOrderFilters} onClick={() => { setProgrammerOrderSearch(''); setProgrammerOrderDateFrom(''); setProgrammerOrderDateTo(''); }}>{t('programmerServiceOrders.clearFilters', { defaultValue: 'Clear' })}</button>
          </div>

          <div className={styles.orderTabs} role="tablist" aria-label={t('programmerServiceOrders.orderTabs', { defaultValue: 'Order status' })}>
            {([
              ['all', 'allOrders', programmerOrderStats.all],
              ['new', 'newOrders', programmerOrderStats.new],
              ['approved', 'approvedOrders', programmerOrderStats.approved],
              ['rejected', 'rejectedOrders', programmerOrderStats.rejected],
            ] as const).map(([filter, labelKey, count]) => (
              <button type="button" role="tab" aria-selected={programmerOrderFilter === filter} className={programmerOrderFilter === filter ? styles.orderTabActive : styles.orderTab} onClick={() => setProgrammerOrderFilter(filter)} key={filter}>
                {t(`programmerServiceOrders.${labelKey}`, { defaultValue: labelKey })}<span>{count}</span>
              </button>
            ))}
          </div>

          <div className={styles.orderTableWrap}>
            <table className={styles.orderTable}>
              <thead>
                <tr>
                  <th>{t('programmerServiceOrders.service', { defaultValue: 'Service' })}</th>
                  <th>{t('programmerServiceOrders.vehicle', { defaultValue: 'Vehicle' })}</th>
                  <th>{t('programmerServiceOrders.ecu', { defaultValue: 'ECU' })}</th>
                  <th>{t('programmerServiceOrders.programmer', { defaultValue: 'Programmer' })}</th>
                  <th>{t('programmerServiceOrders.programmerPrice', { defaultValue: 'Programmer price' })}</th>
                  <th>{t('programmerServiceOrders.agentPrice', { defaultValue: 'Selling price' })}</th>
                  <th>{t('programmerServiceOrders.statusLabel', { defaultValue: 'Status' })}</th>
                  <th>{t('programmerServiceOrders.createdDate', { defaultValue: 'Created date' })}</th>
                  <th>{t('programmerServiceOrders.actions', { defaultValue: 'Actions' })}</th>
                </tr>
              </thead>
              <tbody>
                {visibleProgrammerOrders.map((order) => {
                  const service = serviceDetails.get(order.vehicleEcuServiceId);
                  const serviceName = order.serviceName || service?.serviceName || t('programmerServiceOrders.unknownService', { defaultValue: 'Unknown service' });
                   const vehicleName = order.vehicleName || service?.vehicleName || '—';
                   const ecuName = order.ecuName || (service ? `${service.ecuManufacturer} ${service.ecuModel}` : '—');
                  const programmerName = order.programmerName || programmerNames.get(`${order.vehicleEcuServiceId}:${order.programmerUserId}`) || t('programmerServiceOrders.unknownProgrammer', { defaultValue: 'Programmer not specified' });
                  const isExpanded = expandedProgrammerOrderId === order.id;
                  return (
                    <Fragment key={order.id}>
                      <tr className={isExpanded ? styles.orderTableRowExpanded : undefined}>
                        <td data-label={t('programmerServiceOrders.service', { defaultValue: 'Service' })}><strong>{serviceName}</strong></td>
                        <td data-label={t('programmerServiceOrders.vehicle', { defaultValue: 'Vehicle' })}>{vehicleName}</td>
                        <td data-label={t('programmerServiceOrders.ecu', { defaultValue: 'ECU' })}>{ecuName}</td>
                        <td data-label={t('programmerServiceOrders.programmer', { defaultValue: 'Programmer' })}>{programmerName}</td>
                        <td data-label={t('programmerServiceOrders.programmerPrice', { defaultValue: 'Programmer price' })} className={styles.orderTablePrice}>{money(order.programmerPriceSnapshot)}</td>
                        <td data-label={t('programmerServiceOrders.agentPrice', { defaultValue: 'Selling price' })} className={styles.orderTablePrice}>{money(order.sellingPriceSnapshot)}</td>
                        <td data-label={t('programmerServiceOrders.statusLabel', { defaultValue: 'Status' })}><span className={`${styles.orderStatusBadge} ${order.status === 0 ? styles.orderStatusNew : order.status === 4 ? styles.orderStatusRejected : styles.orderStatusApproved}`}>{getOrderStatusLabel(order.status)}</span></td>
                        <td data-label={t('programmerServiceOrders.createdDate', { defaultValue: 'Created date' })}>{new Date(order.createdAt).toLocaleDateString()}</td>
                        <td data-label={t('programmerServiceOrders.actions', { defaultValue: 'Actions' })}>
                          <div className={styles.orderTableActions}>
                            <button type="button" className={styles.detailsButton} onClick={() => setExpandedProgrammerOrderId(isExpanded ? null : order.id)}><ChevronDown size={15} className={isExpanded ? styles.detailsIconOpen : undefined} />{t('programmerServiceOrders.details', { defaultValue: 'Details' })}</button>
                            {order.status === 0 && <button type="button" className={styles.tableConfirmButton} onClick={() => void handleOrderStatus(order.id, 1)} disabled={isSubmitting}><Check size={14} /></button>}
                            {order.status === 0 && <button type="button" className={styles.tableRejectButton} onClick={() => void handleOrderStatus(order.id, 4)} disabled={isSubmitting}><X size={14} /></button>}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && <tr className={styles.orderDetailsTableRow}><td colSpan={9}><div className={styles.orderDetailsPanel}>
                         <div><span>{t('programmerServiceOrders.agent', { defaultValue: 'Agent' })}</span><strong>{order.agentName || order.agentCode || order.agentId || '—'}</strong></div>
                        <div><span>{t('programmerServiceOrders.service', { defaultValue: 'Service' })}</span><strong>{serviceName}</strong></div>
                        <div><span>{t('programmerServiceOrders.vehicle', { defaultValue: 'Vehicle' })}</span><strong>{vehicleName}</strong></div>
                        <div><span>{t('programmerServiceOrders.ecu', { defaultValue: 'ECU' })}</span><strong>{ecuName}</strong></div>
                        <div><span>{t('programmerServiceOrders.balance', { defaultValue: 'Balance' })}</span><strong>{money(order.balanceAmd)}</strong></div>
                        {order.notes && <div><span>{t('programmerServiceOrders.notes', { defaultValue: 'Notes' })}</span><strong>{order.notes}</strong></div>}
                      </div></td></tr>}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {!visibleProgrammerOrders.length && <p className={styles.emptyState}>{t('programmerServiceOrders.noOrders', { defaultValue: 'No orders.' })}</p>}
          </div>
          {programmerOrderPageCount > 1 && <div className={styles.orderPagination}>
            <button type="button" onClick={() => setProgrammerOrderPage((page) => Math.max(1, page - 1))} disabled={programmerOrderPage === 1}>{t('programmerServiceOrders.previous', { defaultValue: 'Previous' })}</button>
            <span>{programmerOrderPage} / {programmerOrderPageCount}</span>
            <button type="button" onClick={() => setProgrammerOrderPage((page) => Math.min(programmerOrderPageCount, page + 1))} disabled={programmerOrderPage === programmerOrderPageCount}>{t('programmerServiceOrders.next', { defaultValue: 'Next' })}</button>
          </div>}
        </section>
      )}
    </div>
  );
};







