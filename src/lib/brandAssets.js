export const jujugLogoUrl = '/brand/jujug-logo.webp';

const serviceAssets = {
  JUJUG_PENUMPANG: {
    name: 'Jujug Penumpang',
    image: '/brand/service-penumpang.webp',
  },
  JUJUG_PAKETAN: {
    name: 'Jujug Paketan',
    image: '/brand/service-paketan.webp',
  },
  JUJUG_PESANAN: {
    name: 'Jujug Pesanan',
    image: '/brand/service-pesanan.webp',
  },
  RESIKI: { name: 'Resiki', image: '/brand/service-resiki.webp' },
  UMBAIH: { name: 'Umbaih', image: '/brand/service-umbaih.webp' },
  JAGA: { name: 'Jaga', image: '/brand/service-jaga.webp' },
};

export function serviceBrand(serviceType) {
  return serviceAssets[serviceType] || {
    name: serviceType || 'Layanan',
    image: jujugLogoUrl,
  };
}
