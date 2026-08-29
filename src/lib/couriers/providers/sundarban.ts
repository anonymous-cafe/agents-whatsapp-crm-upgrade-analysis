import { CourierProviderAdapter, CourierProviderCode, CourierProviderCredentials, CourierShipmentRequest, CourierShipmentResponse, CourierTrackingResponse } from '../types'

export class SundarbanCourierProvider implements CourierProviderAdapter {
  public readonly code: CourierProviderCode = 'sundarban'
  public readonly name = 'Sundarban Courier'
  public readonly credentials: CourierProviderCredentials

  constructor(credentials: CourierProviderCredentials) {
    this.credentials = credentials
  }

  async createShipment(request: CourierShipmentRequest): Promise<CourierShipmentResponse> {
    this.assertCredentials()

    const payload = {
      booking_id: request.externalId,
      order_reference: request.orderNumber,
      pickup_details: {
        name: request.pickupAddress.name,
        phone: request.pickupAddress.phone,
        address: request.pickupAddress.line1,
        city: request.pickupAddress.city,
        postal_code: request.pickupAddress.postalCode,
      },
      delivery_details: {
        name: request.deliveryAddress.name,
        phone: request.deliveryAddress.phone,
        address: request.deliveryAddress.line1,
        city: request.deliveryAddress.city,
        postal_code: request.deliveryAddress.postalCode,
      },
      package_info: {
        weight_kg: request.packageDetails.weightKg || 0,
        length_cm: request.packageDetails.lengthCm || 0,
        width_cm: request.packageDetails.widthCm || 0,
        height_cm: request.packageDetails.heightCm || 0,
        declared_value: request.packageDetails.value || 0,
      },
      service_code: request.serviceType || 'standard',
      notes: request.notes,
    }

    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber: `SUNDARBAN-${Date.now()}`,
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
      currentLocation: 'Sundarban Hub',
      estimatedDeliveryDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      raw: { message: 'Stubbed Sundarban tracking response' },
    }
  }

  private assertCredentials() {
    if (!this.credentials.apiKey && !this.credentials.token) {
      throw new Error('Sundarban credentials are required. Provide COURIER_SUNDARBAN_API_KEY or tenant courier provider credentials.')
    }
  }
}
