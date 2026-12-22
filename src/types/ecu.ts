export type EcuApprovalStatus = 0 | 1 | 2 | 3;
export type EcuPricingStatus = 0 | 1 | 2 | 3;

export interface EcuDto {
  id: number;
  manufacturer: string;
  model: string;
  hardwareNumber?: string | null;
  softwareNumber?: string | null;
  description?: string | null;
  isActive: boolean;
  approvalStatus: EcuApprovalStatus;
  proposedByUserId: number;
  approvedByUserId?: number | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface EcuVersionDto {
  id: number;
  ecuId: number;
  hardwareNumber?: string | null;
  softwareNumber?: string | null;
  createdAt: string;
}

export interface VehicleEcuVersionDto {
  id: number;
  vehicleEcuId: number;
  ecuVersionId: number;
  ecuId: number;
  hardwareNumber?: string | null;
  softwareNumber?: string | null;
  createdAt: string;
}

export interface VehicleEcuDto {
  id: number;
  vehicleDefinitionId: number;
  vehicleName: string;
  ecuId: number;
  ecuManufacturer: string;
  ecuModel: string;
  hardwareNumber?: string | null;
  softwareNumber?: string | null;
  isActive: boolean;
  approvalStatus: EcuApprovalStatus;
  proposedByUserId: number;
  approvedByUserId?: number | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
}

export interface VehicleEcuServiceDto {
  id: number;
  vehicleEcuId: number;
  ecuVersionId?: number | null;
  vehicleDefinitionId: number;
  vehicleName: string;
  ecuId: number;
  ecuManufacturer: string;
  ecuModel: string;
  hardwareNumber?: string | null;
  softwareNumber?: string | null;
  serviceId: number;
  serviceName: string;
  isActive: boolean;
  approvalStatus: EcuApprovalStatus;
  proposedByUserId: number;
  approvedByUserId?: number | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
}

export interface EcuProgrammerPricingDto {
  id: number;
  vehicleEcuServiceId: number;
  vehicleDefinitionId: number;
  vehicleName: string;
  ecuId: number;
  ecuManufacturer: string;
  ecuModel: string;
  hardwareNumber?: string | null;
  softwareNumber?: string | null;
  serviceId: number;
  serviceName: string;
  programmerUserId: number;
  programmerUsername: string;
  programmerPrice: number;
  sellingPrice: number;
  currency: string;
  status: EcuPricingStatus;
  isActive: boolean;
  version: number;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  reviewedByUserId?: number | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  notes?: string | null;
  submittedAt: string;
  updatedAt?: string | null;
}
