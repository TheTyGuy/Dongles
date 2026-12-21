import type { AppProps } from 'next/app';
import Head from 'next/head';
import { FallingLeaves, FallingSnow } from '@/components/SkinDecor';
import { SkinProvider } from '@/lib/useSkin';
import '@/styles/globals.css';

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <title>Dongles</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <SkinProvider>
        <FallingLeaves />
        <FallingSnow />
        <Component {...pageProps} />
      </SkinProvider>
    </>
  );
}
