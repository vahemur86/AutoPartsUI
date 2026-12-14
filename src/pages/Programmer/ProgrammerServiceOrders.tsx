import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { RefreshCw, Send } from 'lucide-react';
import { programmerServiceOrdersService } from '@/services/programmerServiceOrders';
import type { ProgrammerServiceOrder, ProgrammerServicePayment, ProgrammerServicePaymentMethod } from '@/types/programmerServiceOrders';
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
}

const PaymentMethod = { BankTransfer: 0, Cash: 1 } as const;

const money = (value: number | null | undefined) => {
  if (value == null) return 'AMD missing';
  return value.toFixed(2) + ' AMD';
};

export const ProgrammerServiceOrders = ({
  view = 'default',
  notificationRefreshKey,
}: Props) => {
  const { t } = useTranslation();

  const [orders, setOrders] = useState<ProgrammerServiceOrder[]>([]);
  const [payments, setPayments] = useState<ProgrammerServicePayment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentTab, setPaymentTab] = useState<'submit' | 'history' | 'paidOrders'>('submit');

  // Payment form state
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<ProgrammerServicePaymentMethod>(PaymentMethod.BankTransfer);
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [receiptReference, setReceiptReference] = useState<string>('');
  const [comment, setComment] = useState<string>('');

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

  const paidOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.balanceAmd === 0 &&
          order.status === 3 &&
          order.confirmedAt !== null
      ),
    [orders]
  );

  const loadOrders = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await programmerServiceOrdersService.getForProgrammer();
      setOrders(data.results);

      if (view === 'payments') {
        try {
          const paymentsData = await programmerServiceOrdersService.getAgentPayments();
          setPayments(paymentsData);
        } catch (paymentsErr) {
          console.warn('Failed to load payments:', paymentsErr);
          setPayments([]);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load orders';
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

   const handleSubmitPayment = async () => {
    try {
      if (!selectedOrderId) {
        toast.error('Please select an order');
        return;
      }
      if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
        toast.error('Please enter a valid payment amount');
        return;
      }

      const selectedOrder = unpaidOrders.find(o => o.id === selectedOrderId);
      if (!selectedOrder || parseFloat(paymentAmount) > selectedOrder.balanceAmd) {
        toast.error('Payment amount exceeds outstanding balance');
        return;
      }

      setIsSubmitting(true);

      await programmerServiceOrdersService.submitAgentPayment({
        amountAmd: parseFloat(paymentAmount),
        method: paymentMethod,
        paymentDate: paymentDate,
        receiptReference: receiptReference || null,
        comment: comment || null,
        programmerUserId: selectedOrder.programmerUserId,
      });

      toast.success('Payment submitted successfully');
      setSelectedOrderId(null);
      setPaymentAmount('');
      setReceiptReference('');
      setComment('');
      await loadOrders();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit payment';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, [notificationRefreshKey]);

  if (isLoading) {
    return <div className={styles.loading}>{t('common.loading')}</div>;
  }

  return (
    <div className={styles.container}>
      {error && <p className={styles.error} role="alert">{error}</p>}

      {view === 'payments' ? (
        <>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <h3>{t('programmerServiceOrders.paymentSubmission', { defaultValue: 'Submit Payment' })}</h3>
            </div>

            <div className={styles.paymentTabs}>
              <button
                type="button"
                role="tab"
                aria-selected={paymentTab === 'submit'}
                className={paymentTab === 'submit' ? styles.tabActive : ''}
                onClick={() => setPaymentTab('submit')}
              >
                {t('programmerServiceOrders.paymentSubmission', { defaultValue: 'Submit Payment' })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={paymentTab === 'history'}
                className={paymentTab === 'history' ? styles.tabActive : ''}
                onClick={() => setPaymentTab('history')}
              >
                {t('repayments.paymentHistory', { defaultValue: 'Payment History' })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={paymentTab === 'paidOrders'}
                className={paymentTab === 'paidOrders' ? styles.tabActive : ''}
                onClick={() => setPaymentTab('paidOrders')}
              >
                {t('programmerServiceOrders.menu.payments', { defaultValue: 'Paid Orders' })}
              </button>
            </div>

            {paymentTab === 'submit' && (
              <div className={styles.panelContent}>
                <div className={styles.paymentForm}>
                  <div className={styles.formGroup}>
                    <label htmlFor="order-select">{t('programmerServiceOrders.selectOrder')}</label>
                    <select
                      id="order-select"
                      value={selectedOrderId || ''}
                      onChange={(e) => {
                        setSelectedOrderId(e.target.value || null);
                        setPaymentAmount('');
                      }}
                      className={styles.formInput}
                    >
                      <option value="">{t('programmerServiceOrders.selectAnOrder')}</option>
                      {unpaidOrders.map((order) => (
                        <option key={order.id} value={order.id}>
                          {order.serviceName} ({order.vehicleName}) - {money(order.balanceAmd)} due
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedOrderId && (
                    <>
                      <div className={styles.formGroup}>
                        <label>{t('programmerServiceOrders.orderDetails')}</label>
                        <div className={styles.orderDetails}>
                          {(() => {
                            const order = unpaidOrders.find(o => o.id === selectedOrderId);
                            return order ? (
                              <>
                                <div><strong>{t('programmerServiceOrders.service')}:</strong> {order.serviceName}</div>
                                <div><strong>{t('programmerServiceOrders.vehicle')}:</strong> {order.vehicleName}</div>
                                <div><strong>{t('programmerServiceOrders.ecu')}:</strong> {order.ecuName}</div>
                                <div><strong>{t('programmerServiceOrders.balanceDue')}:</strong> {money(order.balanceAmd)}</div>
                              </>
                            ) : null;
                          })()}
                        </div>
                      </div>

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
                    </>
                  )}

                  {!selectedOrderId && unpaidOrders.length === 0 && (
                    <p>{t('programmerServiceOrders.noUnpaidOrders', { defaultValue: 'No unpaid orders.' })}</p>
                  )}
                </div>
              </div>
            )}

            {paymentTab === 'history' && (
              <div className={styles.panelContent}>
                <div className={styles.orderList}>
                  {payments.map((payment) => (
                    <article className={styles.orderCard} key={payment.id}>
                      <div>
                        <strong>Payment: {money(payment.amountAmd)}</strong>
                      </div>
                    </article>
                  ))}
                  {!payments.length && <p>{t('programmerServiceOrders.noPaymentHistory', { defaultValue: 'No history.' })}</p>}
                </div>
              </div>
            )}

            {paymentTab === 'paidOrders' && (
              <div className={styles.panelContent}>
                <div className={styles.orderList}>
                  {paidOrders.map((order) => (
                    <article className={styles.orderCard} key={order.id}>
                      <div>
                        <strong>{order.serviceName} (Paid)</strong>
                        <span>{money(order.paidAmountAmd)}</span>
                      </div>
                    </article>
                  ))}
                  {!paidOrders.length && <p>{t('programmerServiceOrders.noPaidOrders', { defaultValue: 'No paid orders.' })}</p>}
                </div>
              </div>
            )}
          </section>
        </>
      ) : (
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
                <div>
                  <strong>{order.serviceName}</strong>
                  <span>{money(order.balanceAmd)}</span>
                </div>
              </article>
            ))}
            {!orders.length && <p>{t('programmerServiceOrders.noOrders', { defaultValue: 'No orders.' })}</p>}
          </div>
        </section>
      )}
    </div>
  );
};
