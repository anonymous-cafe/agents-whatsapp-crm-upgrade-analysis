import { CourierProviderAdapter, CourierProviderCode, CourierProviderCredentials } from './types'
import { SteadfastCourierProvider } from './providers/steadfast'
import { PathaoCourierProvider } from './providers/pathao'
import { RedXCourierProvider } from './providers/redx'
import { PaperflyCourierProvider } from './providers/paperfly'
import { ECourierProvider } from './providers/ecourier'
import { SundarbanCourierProvider } from './providers/sundarban'

export * from './types'

const courierProviderRegistry: Record<CourierProviderCode, new (credentials: CourierProviderCredentials) => CourierProviderAdapter> = {
  steadfast: SteadfastCourierProvider,
  pathao: PathaoCourierProvider,
  redx: RedXCourierProvider,
  paperfly: PaperflyCourierProvider,
  ecourier: ECourierProvider,
  sundarban: SundarbanCourierProvider,
}

export const availableCourierProviders = Object.keys(courierProviderRegistry) as CourierProviderCode[]

export function createCourierProviderAdapter(
  provider: CourierProviderCode,
  credentials: CourierProviderCredentials,
): CourierProviderAdapter {
  const ProviderConstructor = courierProviderRegistry[provider]

  if (!ProviderConstructor) {
    throw new Error(`Unsupported courier provider: ${provider}`)
  }

  return new ProviderConstructor(credentials)
}
