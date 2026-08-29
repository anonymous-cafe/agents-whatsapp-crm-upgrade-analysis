import { CourierProviderAdapter, CourierProviderCode, CourierProviderCredentials, CourierShipmentRequest, CourierShipmentResponse, CourierTrackingResponse } from '../types'

export class SteadfastCourierProvider implements CourierProviderAdapter {
  public readonly code: CourierProviderCode = 'steadfast'
  public readonly name = 'Steadfast'
  public readonly credentials: CourierProviderCredentials

  constructor(credentials: CourierProviderCredentials) {
    this.credentials = credentials
  }

  async createShipment(request: CourierShipmentRequest): Promise<CourierShipmentResponse> {
    this.assertCredentials()

    const payload = {
      order_id: request.externalId,
      order_number: request.orderNumber,
      service_type: request.serviceType || 'standard',
      sender: {
        name: request.pickupAddress.name,
        phone: request.pickupAddress.phone,
        address: [request.pickupAddress.line1, request.pickupAddress.line2].filter(Boolean).join(', '),
        city: request.pickupAddress.city,
        state: request.pickupAddress.state,
        postal_code: request.pickupAddress.postalCode,
        country: request.pickupAddress.country,
      },
      recipient: {
        name: request.deliveryAddress.name,
        phone: request.deliveryAddress.phone,
        address: [request.deliveryAddress.line1, request.deliveryAddress.line2].filter(Boolean).join(', '),
        city: request.deliveryAddress.city,
        state: request.deliveryAddress.state,
        postal_code: request.deliveryAddress.postalCode,
        country: request.deliveryAddress.country,
      },
      package: {
        weight_kg: request.packageDetails.weightKg || 0,
        length_cm: request.packageDetails.lengthCm || 0,
        width_cm: request.packageDetails.widthCm || 0,
        height_cm: request.packageDetails.heightCm || 0,
        description: request.packageDetails.itemDescription || 'Order shipment',
        value: request.packageDetails.value || 0,
      },
      notes: request.notes,
    }

    // When a real provider API is available, replace this stub with a POST to the provider endpoint.
    // Example: await this.callProviderApi('/shipments', payload)
    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber: `STEADFAST-${Date.now()}`,
      status: 'pending',
      estimatedDeliveryDate: undefined,
      raw: payload,
    }
  }

  async trackShipment(trackingNumber: string): Promise<CourierTrackingResponse> {
    this.assertCredentials()

    // When a real provider API is available, replace this stub with a GET to the provider endpoint.
    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber,
      status: 'in_transit',
      lastUpdated: new Date().toISOString(),
      currentLocation: 'Warehouse',
      estimatedDeliveryDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      raw: { message: 'Stubbed Steadfast tracking response' },
    }
  }

  private assertCredentials() {
    if (!this.credentials.apiKey && !this.credentials.token) {
      throw new Error(
        'Steadfast credentials are required. Provide COURIER_STEADFAST_API_KEY or tenant courier provider credentials.',
      )
    }
  }
}
