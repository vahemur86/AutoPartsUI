# Payment Logic Refactoring - ProgrammerServiceOrders Component

## Overview
Fixed the incorrect payment flow logic in the `ProgrammerServiceOrders` component to properly separate roles and permissions between agents and programmers.

## Problem Statement
Previously, the component was mixing payment submission and confirmation logic without proper role-based separation:
- ❌ Programmers could initiate payments (incorrect logic)
- ❌ No clear distinction between agent and programmer responsibilities
- ❌ Payment submission form shown to programmers (should be read-only)

## Solution

### Correct Payment Flow

#### **Agent Mode** (`mode="agent"`)
**Route:** `/agent-portal/ecu/payments`

**Responsibility:** Agent (Vendor/Reseller) sends payment to programmer

**UI Components:**
- Order selection dropdown (unpaid orders only)
- Payment amount input (with balance validation)
- Payment method selector (Bank Transfer / Cash)
- Payment date picker
- Receipt reference input (optional)
- Comment textarea (optional)
- Confirm/Cancel buttons

**Data Flow:**
```
Agent selects order
	↓
Enters payment amount
	↓
Selects payment method & date
	↓
Submits payment
	↓
Payment created with status = 0 (Pending)
	↓
Awaits programmer confirmation
```

**API Calls:**
- `getForAgent()` - Load unpaid orders
- `submitAgentPayment()` - Submit payment for confirmation

#### **Programmer Mode** (`mode="programmer"`)
**Route:** `/programmer/...` with `view="payments"`

**Responsibility:** Programmer (Service Provider) receives and confirms/rejects payments

**UI Components:**
- Three payment status tabs:
  - **Pending:** Payments awaiting confirmation
  - **Confirmed:** Confirmed payments
  - **Rejected:** Rejected payments with reasons
- Payment cards showing:
  - Amount (read-only)
  - Payment method (read-only)
  - Date (read-only)
  - Receipt reference (if provided)
  - Comments (if provided)
  - Rejection reason (if rejected)
- Action buttons (Confirm/Reject) for pending payments only

**Data Flow:**
```
Receives payment notification
	↓
Views pending payments list
	↓
Chooses to confirm or reject
	↓
If confirm: Payment status = 1 (Confirmed)
		   Allocate to orders
	↓
If reject: Payment status = 2 (Rejected)
		  Provide rejection reason
```

**API Calls:**
- `getForProgrammerPayments()` - Load received payments
- `confirmProgrammerPayment()` - Confirm payment
- `rejectProgrammerPayment()` - Reject payment with reason

## Payment Status Reference

| Status | Value | Description | Editable |
|--------|-------|-------------|----------|
| Pending | 0 | Awaiting programmer confirmation | ✅ Confirm/Reject |
| Confirmed | 1 | Confirmed and can be allocated to orders | ❌ Read-only |
| Rejected | 2 | Rejected with reason | ❌ Read-only |
| Allocated | 3 | Fully allocated to orders | ❌ Read-only |

## Component Props

```typescript
interface Props {
  mode: 'programmer' | 'agent';        // Required: User role
  view?: 'default' | 'payments' | ...; // Optional: Current view
  initialAgentId?: string;             // Optional: Initial agent ID
  initialOrderId?: string;             // Optional: Initial order ID
  initialPaymentId?: string;           // Optional: Initial payment ID
  notificationRefreshKey?: number;     // Optional: Refresh trigger
}
```

## Key Implementation Details

### Mode Detection
```typescript
if (mode === 'agent') {
  // Show payment submission form
  // Load unpaid orders with getForAgent()
} else {
  // Show payment confirmation/history (read-only)
  // Load received payments with getForProgrammerPayments()
}
```

### Payment Filtering
```typescript
const pendingPayments = payments.filter((p) => p.status === 0);
const confirmedPayments = payments.filter((p) => p.status === 1);
const rejectedPayments = payments.filter((p) => p.status === 2);
```

### Payment Methods
```typescript
const getPaymentMethodLabel = (method: ProgrammerServicePaymentMethod): string => {
  return method === 0 ? 'Bank Transfer' : 'Cash';
};
```

## UI/UX Changes

### Agent Mode UI
- Clean payment form with organized fields
- Order details displayed for reference
- Amount validation against balance due
- Cancel/Submit action buttons

### Programmer Mode UI
- Tabbed interface for payment status filtering
- Payment cards showing all relevant details
- Action buttons only for pending payments
- Status badges with color coding
  - Yellow: Pending
  - Green: Confirmed
  - Red: Rejected
  - Gray: Allocated

## CSS Updates

New styles added to `ProgrammerServiceOrders.module.css`:
- `.paymentCardHeader` - Flexbox layout for amount and status
- `.paymentCardDetails` - Payment details display
- `.paymentCardActions` - Action buttons container
- `.panelContent` - Content wrapper
- `.tabActive` - Active tab styling

## Error Handling

Both modes include:
- Loading state indicators
- Error message display (with role="alert")
- Form validation (agent mode)
- Toast notifications for user feedback
- Disabled state for buttons during submission

## Testing Considerations

### Agent Mode Tests
- [ ] Load unpaid orders correctly
- [ ] Validate payment amount ≤ balance
- [ ] Submit payment with all fields
- [ ] Handle missing required fields
- [ ] Success/error notification display

### Programmer Mode Tests
- [ ] Load received payments
- [ ] Filter payments by status
- [ ] Confirm pending payment
- [ ] Reject pending payment with reason
- [ ] Display payment details correctly
- [ ] Tab switching functionality

## Migration Guide

### For Existing Code
If upgrading from old component:

**Before:**
```tsx
<ProgrammerServiceOrders view="payments" />
```

**After (Agent Portal):**
```tsx
<ProgrammerServiceOrders mode="agent" />
```

**After (Programmer Portal):**
```tsx
<ProgrammerServiceOrders mode="programmer" view="payments" />
```

## Related Files
- Component: `src/pages/Programmer/ProgrammerServiceOrders.tsx`
- Styles: `src/pages/Programmer/ProgrammerServiceOrders.module.css`
- Service: `src/services/programmerServiceOrders.ts`
- Types: `src/types/programmerServiceOrders.ts`

## Git Commit
```
refactor: Separate agent and programmer modes in ProgrammerServiceOrders

- Agent mode shows payment submission form
- Programmer mode shows payment confirmation/history
- Proper role-based UI rendering
```

Commit: `19c51b6`
Branch: `Production`
