import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { RefreshCw, Send, History, Check, X, CheckCircle2, Clock3, XCircle, CircleDollarSign, Search, ChevronDown } from 'lucide-react';
import { programmerServiceOrdersService } from '@/services/programmerServiceOrders';
import type { ProgrammerServiceOrder, ProgrammerServicePayment, ProgrammerServicePaymentMethod } from '@/types/programmerServiceOrders';
import type { EcuProgrammerPricingDto, VehicleEcuServiceDto } from '@/types/ecu';
import { programmerAgentAssignmentsService } from '@/services/programmerAgentAssignments';
import type { ProgrammerAgentAssignment } from '@/services/programmerAgentAssignments';
import { ConfirmationModal, Select, Textarea, TextField } from '@/ui-kit';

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
  if (value == null) return '—';
  return value.toFixed(2) + ' AMD';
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
  initialAgentId,
}: Props) => {
  const { t } = useTranslation();

  const getPaymentStatusLabel = (status: number): string => {
    switch (status) {
      case 0: return t('programmerServiceOrders.pending', { defaultValue: 'Pending' });
      case 1: return t('programmerServiceOrders.confirmed', { defaultValue: 'Confirmed' });
      case 2: return t('programmerServiceOrders.rejected', { defaultValue: 'Rejected' });
      case 3: return t('programmerServiceOrders.allocated', { defaultValue: 'Allocated' });
      default: return t('programmerServiceOrders.statusUnknown', { defaultValue: 'Unknown' });
    }
  };

  const getPaymentMethodLabel = (method: ProgrammerServicePaymentMethod): string =>
    method === PaymentMethod.BankTransfer
      ? t('programmerServiceOrders.bankTransfer', { defaultValue: 'Bank transfer' })
      : t('programmerServiceOrders.cash', { defaultValue: 'Cash' });

  const [orders, setOrders] = useState<ProgrammerServiceOrder[]>([]);
  const [payments, setPayments] = useState<ProgrammerServicePayment[]>([]);
  const [agents, setAgents] = useState<ProgrammerAgentAssignment[]>([]);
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
  const [programmerPaymentTab, setProgrammerPaymentTab] = useState<'pending' | 'confirmed' | 'rejected'>('pending');
  const [rejectionPaymentId, setRejectionPaymentId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [createServiceId, setCreateServiceId] = useState('');
  const [createAgentId, setCreateAgentId] = useState(initialAgentId ?? '');
  const [createVinCode, setCreateVinCode] = useState('');
  const [editingVinOrderId, setEditingVinOrderId] = useState<string | null>(null);
  const [vinDraft, setVinDraft] = useState('');

  useEffect(() => {
    if (mode === 'programmer') {
      setCreateAgentId(initialAgentId ?? '');
      setCreateServiceId('');
      setCreateVinCode('');
    }
  }, [initialAgentId, mode]);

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
      setError(null);

      if (mode === 'agent') {
        // Agent: Load orders for payment submission
        const [data, paymentsData] = await Promise.all([
          programmerServiceOrdersService.getAllForAgent(),
          view === 'payments' ? programmerServiceOrdersService.getAgentPayments() : Promise.resolve([]),
        ]);
        setOrders(data);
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
        setProgrammerPaymentTab(
          paymentsData.some((payment) => payment.status === 0) ? 'pending' : paymentsData.some((payment) => payment.status === 1) ? 'confirmed' : 'rejected'
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : t('programmerServiceOrders.loadFailed', { defaultValue: 'Failed to load data' });
      setError(message);
      toast.error(message);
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
       if (!selectedOrder || parseFloat(paymentAmount) > selectedOrder.balanceAmd) {
          toast.error(t('programmerServiceOrders.amountExceedsBalance', { defaultValue: 'Payment amount exceeds outstanding balance' }));
         return;
       }

       setIsSubmitting(true);

       await programmerServiceOrdersService.submitAgentPayment({
         amountAmd: parseFloat(paymentAmount),
         method: paymentMethod,
         paymentDate: paymentDate,
         receiptReference: receiptReference || null,
         comment: comment || null,
          orderId: selectedOrder.id,
         programmerUserId: selectedOrder.programmerUserId,
       });

       const isFull = isFullPayment(selectedOrder, parseFloat(paymentAmount));
        if (isFull) {
          toast.success(t('programmerServiceOrders.paymentSubmittedWaitingConfirmation', { defaultValue: 'Payment submitted! Awaiting programmer confirmation...' }));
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

  const handleCreateServiceOrder = async () => {
    const vehicleEcuServiceId = Number(createServiceId);
    const vinCode = createVinCode.trim().toUpperCase();
    if (!createAgentId || !Number.isInteger(vehicleEcuServiceId) || vehicleEcuServiceId <= 0 || !vinCode) {
      toast.error(t('programmerServiceOrders.createOrderValidation', { defaultValue: 'Select a service and enter the vehicle VIN before creating the order.' }));
      return;
    }

    try {
      setIsSubmitting(true);
      await programmerServiceOrdersService.createForProgrammerAgent(createAgentId, vehicleEcuServiceId, vinCode);
      setCreateServiceId('');
      setCreateVinCode('');
      toast.success(t('programmerServiceOrders.orderCreated', { defaultValue: 'Service order created.' }));
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('programmerServiceOrders.orderCreateFailed', { defaultValue: 'Failed to create service order.' }));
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
        const message = err instanceof Error ? err.message : t('programmerServiceOrders.paymentDecisionFailed', { defaultValue: 'Failed to confirm payment' });
       toast.error(message);
     } finally {
       setIsSubmitting(false);
     }
   };

  const handleUpdateVin = async (orderId: string) => {
    const vinCode = vinDraft.trim().toUpperCase();
    if (!vinCode) {
      toast.error(t('programmerServiceOrders.vinRequired', { defaultValue: 'Enter the vehicle VIN.' }));
      return;
    }
    try {
      setIsSubmitting(true);
      await programmerServiceOrdersService.updateVin(orderId, vinCode, mode);
      setEditingVinOrderId(null);
      setVinDraft('');
      toast.success(t('programmerServiceOrders.vinUpdated', { defaultValue: 'VIN updated.' }));
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('programmerServiceOrders.vinUpdateFailed', { defaultValue: 'Failed to update VIN.' }));
    } finally {
      setIsSubmitting(false);
    }
  };

    const handleRejectPayment = (paymentId: string) => {
      setRejectionPaymentId(paymentId);
      setRejectionReason('');
    };

    const handleSubmitPaymentRejection = async () => {
      if (!rejectionPaymentId || !rejectionReason.trim()) return;
     try {
       setIsSubmitting(true);
        await programmerServiceOrdersService.rejectProgrammerPayment(rejectionPaymentId, rejectionReason.trim());
        toast.success(t('programmerServiceOrders.paymentRejected', { defaultValue: 'Payment rejected' }));
        setRejectionPaymentId(null);
        setRejectionReason('');
       await loadOrders();
     } catch (err) {
        const message = err instanceof Error ? err.message : t('programmerServiceOrders.paymentDecisionFailed', { defaultValue: 'Failed to reject payment' });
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
       const searchable = `${serviceName} ${vehicleName} ${ecuName} ${programmerName} ${order.vinCode ?? ''}`.toLocaleLowerCase();
      const createdAt = new Date(order.createdAt);
      const matchesStatus = programmerOrderFilter === 'all'
        || (programmerOrderFilter === 'new' && order.status === 0)
        || (programmerOrderFilter === 'approved' && order.status >= 1 && order.status < 4)
        || (programmerOrderFilter === 'rejected' && order.status === 4);
      return matchesStatus && (!query || searchable.includes(query)) && (!from || createdAt >= from) && (!to || createdAt <= to);
    });
  }, [orders, programmerOrderDateFrom, programmerOrderDateTo, programmerOrderFilter, programmerOrderSearch, programmerNames, serviceDetails]);

  const filteredAgentOrders = useMemo(() => {
    const query = programmerOrderSearch.trim().toLocaleLowerCase();
    return orders.filter((order) => {
      const service = serviceDetails.get(order.vehicleEcuServiceId);
      const searchable = `${order.serviceName || service?.serviceName || ''} ${order.vehicleName || service?.vehicleName || ''} ${order.ecuName || ''} ${order.programmerName || ''} ${order.vinCode ?? ''}`.toLocaleLowerCase();
      return !query || searchable.includes(query);
    });
  }, [orders, programmerOrderSearch, serviceDetails]);

  const programmerOrderPageSize = 10;
  const programmerOrderPageCount = Math.max(1, Math.ceil(filteredProgrammerOrders.length / programmerOrderPageSize));
  const visibleProgrammerOrders = filteredProgrammerOrders.slice((programmerOrderPage - 1) * programmerOrderPageSize, programmerOrderPage * programmerOrderPageSize);

  useEffect(() => {
    setProgrammerOrderPage(1);
  }, [programmerOrderDateFrom, programmerOrderDateTo, programmerOrderFilter, programmerOrderSearch]);

  useEffect(() => {
    void loadOrders();
  }, [notificationRefreshKey]);

  // AGENT MODE: Payment Submission Form
  if (mode === 'agent') {
    if (view === 'orders') {
      return (
        <div className={`${styles.container} ${styles.agentTheme}`}>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <h3>{t('programmerServiceOrders.serviceOrders', { defaultValue: 'Service Orders' })}</h3>
            </div>
            <label className={styles.orderSearchField}>
              <span>{t('programmerServiceOrders.searchOrders', { defaultValue: 'Search orders' })}</span>
              <div><Search size={16} aria-hidden="true" /><input value={programmerOrderSearch} onChange={(event) => setProgrammerOrderSearch(event.target.value)} placeholder={t('programmerServiceOrders.searchOrdersPlaceholder', { defaultValue: 'Vehicle, ECU, service or VIN' })} /></div>
            </label>
            <div className={styles.orderList}>
              {filteredAgentOrders.map((order) => (
                <article className={styles.orderCard} data-order-status={order.status} key={order.id}>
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
                     <div><dt>{t('programmerServiceOrders.vinCode', { defaultValue: 'VIN code' })}</dt><dd>{order.vinCode || '—'}</dd></div>
                    <div><dt>{t('programmerServiceOrders.programmerPrice', { defaultValue: 'Programmer price' })}</dt><dd>{money(order.programmerPriceSnapshot)}</dd></div>
                    <div><dt>{t('programmerServiceOrders.agentPrice', { defaultValue: 'Agent selling price' })}</dt><dd>{money(order.sellingPriceSnapshot)}</dd></div>
                    <div><dt>{t('programmerServiceOrders.balance', { defaultValue: 'Balance' })}</dt><dd>{money(order.balanceAmd)}</dd></div>
                  </div>
                      </>
                    );
                  })()}
                   {editingVinOrderId === order.id ? (
                     <div className={styles.vinEditRow}>
                       <TextField label={t('programmerServiceOrders.vinCode', { defaultValue: 'VIN code' })} value={vinDraft} onChange={(event) => setVinDraft(event.target.value.toUpperCase())} />
                       <button type="button" className={styles.buttonPrimary} onClick={() => void handleUpdateVin(order.id)} disabled={isSubmitting}>{t('common.save', { defaultValue: 'Save' })}</button>
                       <button type="button" className={styles.buttonSecondary} onClick={() => setEditingVinOrderId(null)} disabled={isSubmitting}>{t('common.cancel', { defaultValue: 'Cancel' })}</button>
                     </div>
                   ) : (
                     <button type="button" className={styles.textActionButton} onClick={() => { setEditingVinOrderId(order.id); setVinDraft(order.vinCode ?? ''); }} disabled={isSubmitting}>
                       {t('programmerServiceOrders.editVin', { defaultValue: 'Edit VIN' })}
                     </button>
                   )}
                </article>
              ))}
              {!filteredAgentOrders.length && <p className={styles.emptyState}>{t('programmerServiceOrders.noOrders', { defaultValue: 'No orders.' })}</p>}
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
                <Send size={16} aria-hidden="true" />
                <span className={styles.paymentTabDesktopLabel}>{t('programmerServiceOrders.submitPayment', { defaultValue: 'Submit payment' })}</span>
                <span className={styles.paymentTabMobileLabel}>{t('programmerServiceOrders.submitPaymentShort', { defaultValue: 'New payment' })}</span>
              </button>
              <button type="button" className={paymentTab === 'history' ? styles.paymentTabActive : styles.paymentTab} onClick={() => setPaymentTab('history')}>
                <History size={16} aria-hidden="true" />
                <span className={styles.paymentTabDesktopLabel}>{t('programmerServiceOrders.paymentHistory', { defaultValue: 'Payment history' })}</span>
                <span className={styles.paymentTabMobileLabel}>{t('programmerServiceOrders.paymentHistoryShort', { defaultValue: 'History' })}</span>
                <span className={styles.paymentTabCount}>{payments.length}</span>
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
                     return (
                        <article key={order.id} className={`${styles.paymentOrderCard} ${isSelected ? styles.paymentOrderCardSelected : ''}`}>
                          <button type="button" className={styles.paymentOrderCardSummary} onClick={() => { setSelectedOrderId(isSelected ? null : order.id); setPaymentAmount(''); }} aria-pressed={isSelected}>
                            <span className={styles.paymentOrderCardTopline}><strong>{serviceName}</strong><span>#{order.id.slice(0, 8)}</span></span>
                            <span className={styles.paymentOrderCardVehicle}>{vehicleName}</span>
                            <span className={styles.paymentOrderCardEcu}>{ecuName}</span>
                             <span className={styles.paymentOrderCardAmounts}>
                               <span><small>{t('programmerServiceOrders.paid', { defaultValue: 'Paid' })}</small><strong>{money(order.paidAmountAmd)}</strong></span>
                               <span><small>{t('programmerServiceOrders.remaining', { defaultValue: 'Remaining' })}</small><strong>{money(order.balanceAmd)}</strong></span>
                             </span>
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
             <button type="button" role="tab" aria-selected={programmerPaymentTab === 'pending'} className={programmerPaymentTab === 'pending' ? styles.orderTabActive : styles.orderTab} onClick={() => setProgrammerPaymentTab('pending')}>
              <CircleDollarSign size={16} aria-hidden="true" />
               {t('programmerServiceOrders.pendingPayments', { defaultValue: 'Pending payment requests' })}<span>{pendingPayments.length}</span>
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

          <div className={styles.panelContent}>
            {/* PENDING PAYMENTS */}
            {programmerPaymentTab === 'pending' && pendingPayments.length > 0 && (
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
                         <div><strong className={styles.paymentDateLabel}>{t('programmerServiceOrders.date', { defaultValue: 'Date' })}:</strong> <strong className={styles.paymentDateValue}>{new Date(payment.paymentDate).toLocaleDateString()}</strong></div>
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
                           onClick={() => handleRejectPayment(payment.id)}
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
                         <div><strong className={styles.paymentDateLabel}>{t('programmerServiceOrders.date', { defaultValue: 'Date' })}:</strong> <strong className={styles.paymentDateValue}>{new Date(payment.paymentDate).toLocaleDateString()}</strong></div>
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
                         <div><strong className={styles.paymentDateLabel}>{t('programmerServiceOrders.date', { defaultValue: 'Date' })}:</strong> <strong className={styles.paymentDateValue}>{new Date(payment.paymentDate).toLocaleDateString()}</strong></div>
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
             {((programmerPaymentTab === 'pending' && pendingPayments.length === 0) || (programmerPaymentTab === 'confirmed' && confirmedPayments.length === 0) || (programmerPaymentTab === 'rejected' && rejectedPayments.length === 0)) && (
              <p className={styles.emptyState}>{t('programmerServiceOrders.noPaymentsInSection', { defaultValue: 'There are no records in this section.' })}</p>
       )}
       <ConfirmationModal
         open={rejectionPaymentId !== null}
         onOpenChange={(open) => {
           if (!open && !isSubmitting) {
             setRejectionPaymentId(null);
             setRejectionReason('');
           }
         }}
         title={t('programmerServiceOrders.reject', { defaultValue: 'Reject' })}
         description={t('programmerServiceOrders.paymentRejectionReasonPrompt', { defaultValue: 'Enter a reason for rejecting this payment request.' })}
         confirmText={t('programmerServiceOrders.reject', { defaultValue: 'Reject' })}
         cancelText={t('common.cancel')}
         confirmDisabled={!rejectionReason.trim()}
         confirmLoading={isSubmitting}
         onConfirm={() => void handleSubmitPaymentRejection()}
       >
         <Textarea
           label={t('programmerServiceOrders.reason', { defaultValue: 'Reason' })}
           value={rejectionReason}
           onChange={(event) => setRejectionReason(event.target.value)}
           autoFocus
           rows={4}
         />
       </ConfirmationModal>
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

            <div className={styles.orderComposer}>
              <Select
                label={t('programmerServiceOrders.orderFor', { defaultValue: 'Order for' })}
                value={createAgentId}
                onChange={(event) => setCreateAgentId(event.target.value)}
                disabled={isSubmitting}
              >
                 <option value="">{t('programmerServiceOrders.selectAgent', { defaultValue: 'Select an Agent' })}</option>
                {agents.filter((agent) => agent.isActive).map((agent) => (
                  <option key={agent.agentId} value={agent.agentId}>
                    {`${agent.firstName ?? ''} ${agent.lastName ?? ''}`.trim() || agent.agentCode}
                  </option>
                ))}
              </Select>
              <Select
                label={t('programmerServiceOrders.service', { defaultValue: 'Service' })}
                value={createServiceId}
                onChange={(event) => setCreateServiceId(event.target.value)}
                disabled={isSubmitting || !serviceCatalog.length}
              >
                <option value="">{t('common.select', { defaultValue: 'Select' })}</option>
                {serviceCatalog.filter((service) => service.isActive).map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.vehicleName} · {service.ecuManufacturer} {service.ecuModel} · {service.serviceName}
                  </option>
                ))}
              </Select>
              <TextField
                label={t('programmerServiceOrders.vinCode', { defaultValue: 'VIN code' })}
                value={createVinCode}
                onChange={(event) => setCreateVinCode(event.target.value.toUpperCase())}
                placeholder={t('programmerServiceOrders.vinPlaceholder', { defaultValue: 'Enter VIN code' })}
                disabled={isSubmitting}
              />
              <button type="button" className={styles.buttonPrimary} onClick={() => void handleCreateServiceOrder()} disabled={isSubmitting || !createAgentId || !createServiceId || !createVinCode.trim()}>
                {t('programmerServiceOrders.createOrder', { defaultValue: 'Create order' })}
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
                   <th>{t('programmerServiceOrders.vinCode', { defaultValue: 'VIN' })}</th>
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
                          <td data-label={t('programmerServiceOrders.vinCode', { defaultValue: 'VIN' })}>{order.vinCode || '—'}</td>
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
                       {isExpanded && <tr className={styles.orderDetailsTableRow}><td colSpan={10}><div className={styles.orderDetailsPanel}>
                         <div><span>{t('programmerServiceOrders.agent', { defaultValue: 'Agent' })}</span><strong>{order.agentName || order.agentCode || order.agentId || '—'}</strong></div>
                        <div><span>{t('programmerServiceOrders.service', { defaultValue: 'Service' })}</span><strong>{serviceName}</strong></div>
                        <div><span>{t('programmerServiceOrders.vehicle', { defaultValue: 'Vehicle' })}</span><strong>{vehicleName}</strong></div>
                        <div><span>{t('programmerServiceOrders.ecu', { defaultValue: 'ECU' })}</span><strong>{ecuName}</strong></div>
                         <div><span>{t('programmerServiceOrders.vinCode', { defaultValue: 'VIN code' })}</span><strong>{order.vinCode || '—'}</strong></div>
                        <div><span>{t('programmerServiceOrders.balance', { defaultValue: 'Balance' })}</span><strong>{money(order.balanceAmd)}</strong></div>
                        {order.notes && <div><span>{t('programmerServiceOrders.notes', { defaultValue: 'Notes' })}</span><strong>{order.notes}</strong></div>}
                         {editingVinOrderId === order.id ? (
                           <div className={styles.vinEditRow}>
                             <TextField label={t('programmerServiceOrders.vinCode', { defaultValue: 'VIN code' })} value={vinDraft} onChange={(event) => setVinDraft(event.target.value.toUpperCase())} />
                             <button type="button" className={styles.buttonPrimary} onClick={() => void handleUpdateVin(order.id)} disabled={isSubmitting}>{t('common.save', { defaultValue: 'Save' })}</button>
                             <button type="button" className={styles.buttonSecondary} onClick={() => setEditingVinOrderId(null)} disabled={isSubmitting}>{t('common.cancel', { defaultValue: 'Cancel' })}</button>
                           </div>
                         ) : (
                       <button type="button" className={styles.textActionButton} onClick={() => { setEditingVinOrderId(order.id); setVinDraft(order.vinCode ?? ''); }} disabled={isSubmitting}>
                             {t('programmerServiceOrders.editVin', { defaultValue: 'Edit VIN' })}
                           </button>
                         )}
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




