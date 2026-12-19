import type { ComponentProps } from "react";
import { ProgrammerServiceOrders } from "../ProgrammerServiceOrders";

type ProgrammerAgentOrdersSectionProps = Omit<ComponentProps<typeof ProgrammerServiceOrders>, "mode" | "view">;

export const ProgrammerAgentOrdersSection = (props: ProgrammerAgentOrdersSectionProps) => (
  <ProgrammerServiceOrders {...props} mode="programmer" />
);
