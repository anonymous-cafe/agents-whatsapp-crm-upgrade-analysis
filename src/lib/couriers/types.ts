export type CourierProviderCode =
  | 'steadfast'
  | 'pathao'
  | 'redx'
  | 'paperfly'
  | 'ecourier'
  | 'sundarban'

export interface CourierAddress {
  name: string
  phone: string
  line1: string
  line2?: string
  city: string
  state?: string
  postalCode: string
  country?: string
}

export interface CourierPackageDetails {
  weightKg?: number
  lengthCm?: number
  widthCm?: number
  heightCm?: number
  itemDescription?: string
  value?: number
}

export interface CourierShipmentRequest {
  externalId: string
  orderNumber: string
  pickupAddress: CourierAddress
  deliveryAddress: CourierAddress
  packageDetails: CourierPackageDetails
  serviceType?: string
  notes?: string
}

export interface CourierShipmentResponse {
  provider: CourierProviderCode
  providerName: string
  trackingNumber: string
  status: string
  estimatedDeliveryDate?: string
  estimatedDeliveryWindow?: string
  raw?: unknown
}

export interface CourierTrackingResponse {
  provider: CourierProviderCode
  providerName: string
  trackingNumber: string
  status: string
  lastUpdated: string
  currentLocation?: string
  estimatedDeliveryDate?: string
  raw?: unknown
}

export interface CourierProviderCredentials {
  apiKey?: string
  apiSecret?: string
  token?: string
  username?: string
  password?: string
  accountId?: string
  baseUrl?: string
  [key: string]: unknown
}

export interface CourierProviderAdapter {
  code: CourierProviderCode
  name: string
  credentials: CourierProviderCredentials
  createShipment(request: CourierShipmentRequest): Promise<CourierShipmentResponse>
  trackShipment(trackingNumber: string): Promise<CourierTrackingResponse>
}
