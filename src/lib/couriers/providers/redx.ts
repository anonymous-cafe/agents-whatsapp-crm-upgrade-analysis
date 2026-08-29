import { CourierProviderAdapter, CourierProviderCode, CourierProviderCredentials, CourierShipmentRequest, CourierShipmentResponse, CourierTrackingResponse } from '../types'

export class RedXCourierProvider implements CourierProviderAdapter {
  public readonly code: CourierProviderCode = 'redx'
  public readonly name = 'RedX'
  public readonly credentials: CourierProviderCredentials

  constructor(credentials: CourierProviderCredentials) {
    this.credentials = credentials
  }

  async createShipment(request: CourierShipmentRequest): Promise<CourierShipmentResponse> {
    this.assertCredentials()

    const payload = {
      reference_number: request.externalId,
      order_number: request.orderNumber,
      pickup: {
        name: request.pickupAddress.name,
        contact_number: request.pickupAddress.phone,
        address_line: request.pickupAddress.line1,
        city: request.pickupAddress.city,
        postal_code: request.pickupAddress.postalCode,
      },
      delivery: {
        name: request.deliveryAddress.name,
        contact_number: request.deliveryAddress.phone,
        address_line: request.deliveryAddress.line1,
        city: request.deliveryAddress.city,
        postal_code: request.deliveryAddress.postalCode,
      },
      shipment_details: {
        weight: request.packageDetails.weightKg || 0,
        dimensions: {
          length: request.packageDetails.lengthCm || 0,
          width: request.packageDetails.widthCm || 0,
          height: request.packageDetails.heightCm || 0,
        },
        value: request.packageDetails.value || 0,
      },
      service_type: request.serviceType || 'regular',
      notes: request.notes,
    }

    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber: `REDX-${Date.now()}`,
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
      currentLocation: 'Regional Hub',
      estimatedDeliveryDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
      raw: { message: 'Stubbed RedX tracking response' },
    }
  }

  private assertCredentials() {
    if (!this.credentials.apiKey && !this.credentials.token) {
      throw new Error('RedX credentials are required. Provide COURIER_REDX_API_KEY or tenant courier provider credentials.')
    }
  }
}
