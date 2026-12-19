import type { ComponentProps } from "react";
import { ProgrammerServiceOrders } from "../ProgrammerServiceOrders";

type ProgrammerServicePaymentsSectionProps = Omit<ComponentProps<typeof ProgrammerServiceOrders>, "mode" | "view">;

export const ProgrammerServicePaymentsSection = (props: ProgrammerServicePaymentsSectionProps) => (
  <ProgrammerServiceOrders {...props} mode="programmer" view="payments" />
);
