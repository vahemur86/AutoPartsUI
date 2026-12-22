/**
 * Programmer Portal - Shared Types
 */

export type ProgrammerSection = 
  | "overview" 
  | "ecu"
  | "pricing"
  | "agents" 
  | "agentTypes"
  | "agentOrders" 
  | "servicePayments" 
  | "shopOrders" 
  | "submissions"
  | "report";

export type SettingsTab = "ecu" | "agentTypes";
export type EcuWorkspaceTab = "workflow" | "newEcu" | "myEcus" | "vehicleLinks";

export interface NavItem {
  id: ProgrammerSection;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badge?: number;
}

export interface ProgrammerContextType {
  activeSection: ProgrammerSection;
  setActiveSection: (section: ProgrammerSection) => void;
  settingsTab: SettingsTab;
  setSettingsTab: (tab: SettingsTab) => void;
  ecuWorkspaceTab: EcuWorkspaceTab;
  setEcuWorkspaceTab: (tab: EcuWorkspaceTab) => void;
}
