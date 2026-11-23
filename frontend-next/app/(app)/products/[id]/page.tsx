import type { Metadata } from 'next';
import ProductDetail from '@/views/ProductDetail';
import { productMetadata, productJsonLd, loadPublicProduct } from '@/lib/sharePreview';
import JsonLd from '@/components/seo/JsonLd';

// Server component so shared product links get a real preview.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return productMetadata(id);
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [structuredData, initialProduct] = await Promise.all([productJsonLd(id), loadPublicProduct(id)]);
  return (
    <>
      <JsonLd data={structuredData} />
      <ProductDetail initialProduct={initialProduct} />
    </>
  );
}
