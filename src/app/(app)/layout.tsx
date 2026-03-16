import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import Header from "@/components/nav/header"
import HeaderMobile from "@/components/nav/header-mobile"
import MarginWidthWrapper from "@/components/margin-width-wrapper"
import PageWrapper from "@/components/page-wrapper"
import SideNav from "@/components/nav/side-nav"
import { SectionProvider } from "@/context/SectionContext"
import { ThemeProvider } from "@/context/ThemeContext"
import { MapProvider } from "@/context/MapContext"
import { GlobalLoadingProvider } from "@/context/GlobalLoadingContext"
import GlobalContentLoader from "@/components/global-content-loader"
import ProtectedLayout from "@/app/(app)/ProtectedLayout";
import { ModalProvider } from '@/context/ModalContext';
import { SideNavProvider } from '@/context/SideNavContext';
import PermissionGate from "@/components/PermissionGate"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "TxRPDB",
  description: "Texas Rigid Pavement Database (TxRPDB)",
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className={`bg-white ${inter.className}`}>
      <ProtectedLayout>
        <ThemeProvider>
          <MapProvider>
            <SideNavProvider>
              <GlobalLoadingProvider>
                {/* Add the GlobalContentLoader here */}
                <GlobalContentLoader />
                <div className="flex">
                  <SideNav />
                  <main className="flex-1">
                    <MarginWidthWrapper>
                      <Header />
                      <HeaderMobile />
                      <PageWrapper>
                        <SectionProvider>
                          <ModalProvider>
                            <PermissionGate>
                              {children}
                            </PermissionGate>
                          </ModalProvider>
                        </SectionProvider>
                      </PageWrapper>
                    </MarginWidthWrapper>
                  </main>
                </div>
              </GlobalLoadingProvider>
            </SideNavProvider>
          </MapProvider>
        </ThemeProvider>
      </ProtectedLayout>
    </div>
  )
}
