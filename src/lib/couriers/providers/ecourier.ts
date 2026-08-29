import { CourierProviderAdapter, CourierProviderCode, CourierProviderCredentials, CourierShipmentRequest, CourierShipmentResponse, CourierTrackingResponse } from '../types'

export class ECourierProvider implements CourierProviderAdapter {
  public readonly code: CourierProviderCode = 'ecourier'
  public readonly name = 'eCourier'
  public readonly credentials: CourierProviderCredentials

  constructor(credentials: CourierProviderCredentials) {
    this.credentials = credentials
  }

  async createShipment(request: CourierShipmentRequest): Promise<CourierShipmentResponse> {
    this.assertCredentials()

    const payload = {
      reference_no: request.externalId,
      order_no: request.orderNumber,
      pickup: {
        fullname: request.pickupAddress.name,
        mobile: request.pickupAddress.phone,
        address: request.pickupAddress.line1,
        city: request.pickupAddress.city,
        postal_code: request.pickupAddress.postalCode,
      },
      delivery: {
        fullname: request.deliveryAddress.name,
        mobile: request.deliveryAddress.phone,
        address: request.deliveryAddress.line1,
        city: request.deliveryAddress.city,
        postal_code: request.deliveryAddress.postalCode,
      },
      parcel: {
        weight: request.packageDetails.weightKg || 0,
        dimensions: {
          length: request.packageDetails.lengthCm || 0,
          width: request.packageDetails.widthCm || 0,
          height: request.packageDetails.heightCm || 0,
        },
        value: request.packageDetails.value || 0,
      },
      service_type: request.serviceType || 'default',
      remarks: request.notes,
    }

    return {
      provider: this.code,
      providerName: this.name,
      trackingNumber: `ECOURIER-${Date.now()}`,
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
      currentLocation: 'eCourier Sorting Facility',
      estimatedDeliveryDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
      raw: { message: 'Stubbed eCourier tracking response' },
    }
  }

  private assertCredentials() {
    if (!this.credentials.apiKey && !this.credentials.token) {
      throw new Error('eCourier credentials are required. Provide COURIER_ECOURIER_API_KEY or tenant courier provider credentials.')
    }
  }
}
