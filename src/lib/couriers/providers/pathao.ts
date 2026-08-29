import { CourierProviderAdapter, CourierProviderCode, CourierProviderCredentials, CourierShipmentRequest, CourierShipmentResponse, CourierTrackingResponse } from '../types'

export class PathaoCourierProvider implements CourierProviderAdapter {
  public readonly code: CourierProviderCode = 'pathao'
  public readonly name = 'Pathao Courier'
  public readonly credentials: CourierProviderCredentials

  constructor(credentials: CourierProviderCredentials) {
    this.credentials = credentials
  }

  async createShipment(request: CourierShipmentRequest): Promise<CourierShipmentResponse> {
    this.assertCredentials()

    const payload = {
      order_reference: request.orderNumber,
      pickup: {
        name: request.pickupAddress.name,
        phone: request.pickupAddress.phone,
        address_line: request.pickupAddress.line1,
        area: request.pickupAddress.line2,
        city: request.pickupAddress.city,
        postal_code: request.pickupAddress.postalCode,
      },
      delivery: {
        name: request.deliveryAddress.name,
        phone: request.deliveryAddress.phone,
        address_line: request.deliveryAddress.line1,
        area: request.deliveryAddress.line2,
        city: request.deliveryAddress.city,
        postal_code: request.deliveryAddress.postalCode,
      },
      package: {
        weight_kg: request.packageDetails.weightKg || 0,
        dimensions: {
          length_cm: request.packageDetails.lengthCm || 0,
          width_cm: request.packageDetails.widthCm || 0,
          height_cm: request.packageDetails.heightCm || 0,
        },
        value: request.packageDetails.value || 0,
      },
      service_type: request.serviceType || 'standard',
      notes: request.notes,
    }

    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber: `PATHAO-${Date.now()}`,
      status: 'pending',
      estimatedDeliveryDate: undefined,
      raw: payload,
    }
  }

  async trackShipment(trackingNumber: string): Promise<CourierTrackingResponse> {
    this.assertCredentials()

    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber,
      status: 'in_transit',
      lastUpdated: new Date().toISOString(),
      currentLocation: 'Distribution Center',
      estimatedDeliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      raw: { message: 'Stubbed Pathao tracking response' },
    }
  }

  private assertCredentials() {
    if (!this.credentials.apiKey && !this.credentials.token) {
      throw new Error(
        'Pathao Courier credentials are required. Provide COURIER_PATHAO_API_KEY or tenant courier provider credentials.',
      )
    }
  }
}
