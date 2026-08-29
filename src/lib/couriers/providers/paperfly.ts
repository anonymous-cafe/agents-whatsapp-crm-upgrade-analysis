import { CourierProviderAdapter, CourierProviderCode, CourierProviderCredentials, CourierShipmentRequest, CourierShipmentResponse, CourierTrackingResponse } from '../types'

export class PaperflyCourierProvider implements CourierProviderAdapter {
  public readonly code: CourierProviderCode = 'paperfly'
  public readonly name = 'Paperfly'
  public readonly credentials: CourierProviderCredentials

  constructor(credentials: CourierProviderCredentials) {
    this.credentials = credentials
  }

  async createShipment(request: CourierShipmentRequest): Promise<CourierShipmentResponse> {
    this.assertCredentials()

    const payload = {
      order_id: request.externalId,
      customer_reference: request.orderNumber,
      pickup_address: {
        name: request.pickupAddress.name,
        phone: request.pickupAddress.phone,
        address: request.pickupAddress.line1,
        city: request.pickupAddress.city,
        pincode: request.pickupAddress.postalCode,
      },
      delivery_address: {
        name: request.deliveryAddress.name,
        phone: request.deliveryAddress.phone,
        address: request.deliveryAddress.line1,
        city: request.deliveryAddress.city,
        pincode: request.deliveryAddress.postalCode,
      },
      package: {
        weight_kg: request.packageDetails.weightKg || 0,
        dimensions: {
          length_cm: request.packageDetails.lengthCm || 0,
          width_cm: request.packageDetails.widthCm || 0,
          height_cm: request.packageDetails.heightCm || 0,
        },
        declared_value: request.packageDetails.value || 0,
      },
      delivery_type: request.serviceType || 'standard',
      notes: request.notes,
    }

    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber: `PAPERFLY-${Date.now()}`,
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
      currentLocation: 'Paperfly Logistics Hub',
      estimatedDeliveryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      raw: { message: 'Stubbed Paperfly tracking response' },
    }
  }

  private assertCredentials() {
    if (!this.credentials.apiKey && !this.credentials.token) {
      throw new Error('Paperfly credentials are required. Provide COURIER_PAPERFLY_API_KEY or tenant courier provider credentials.')
    }
  }
}
