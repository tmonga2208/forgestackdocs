import { Footer, Layout, Navbar } from 'nextra-theme-docs'
import { Banner, Head } from 'nextra/components'
import { getPageMap } from 'nextra/page-map'
import 'nextra-theme-docs/style.css'
import { ReactNode } from 'react';
import Image from 'next/image';
import "./new_styles.css"
import { Analytics } from "@vercel/analytics/next"


export const metadata = {
  title: "ForgeStack Docs",
  description: "Docs for create-forgestack: a Next.js + Firebase starter with a CLI and an MCP server for AI agents.",
}

const banner = <Banner storageKey="forgestack-2.4.0">ForgeStack 2.4.0: production-ready template, 14 Firebase parts and an MCP server 🎉</Banner>
const navbar = (
  <Navbar
    logo={<div className='main-logo'><Image src="/logo.png" alt='logo' height={40} width={40} /><b>ForgeStack</b></div>}
  />
)
const footer = <Footer>MIT {new Date().getFullYear()} © ForgeStack.</Footer>

// Define sidebar order
const sidebarOrder = ["introduction", "getting-started", "ai-agents", "usage", "templates"];

export default async function RootLayout({ children }: { children: ReactNode }) {

  let pageMap = await getPageMap();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pageMap = pageMap.sort((a: any, b: any) => {
    return sidebarOrder.indexOf(a.name) - sidebarOrder.indexOf(b.name);
  });

  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <Head>
        {/* Your additional tags */}
      </Head>
      <body>
        <Layout
          banner={banner}
          navbar={navbar}
          pageMap={pageMap}
          docsRepositoryBase="https://github.com/tmonga2208/forgestackdocs/tree/master"
          footer={footer}
        >
          <Analytics />
          {children}
        </Layout>
      </body>
    </html>
  );
}
