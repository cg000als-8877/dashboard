import { Inter, Space_Grotesk, JetBrains_Mono, Noto_Serif_Bengali } from "next/font/google";
import "./globals.css";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { MonthProvider } from "@/components/providers/MonthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { DensityProvider } from "@/components/providers/DensityProvider";
import { ZoomProvider } from "@/components/providers/ZoomProvider";
import { IdleProvider } from "@/components/providers/IdleProvider";
import { ClientAutoRefresh } from "@/components/providers/ClientAutoRefresh";
import { PwaManager } from "@/components/providers/PwaManager";
import { PushNotificationManager } from "@/components/providers/PushNotificationManager";
import { AppWelcomeSplash } from "@/components/ui/AppWelcomeSplash";
import { BackgroundCanvas } from "@/components/ui/BackgroundCanvas";
import { ForegroundSnow } from "@/components/ui/ForegroundSnow";


const inter = Inter({ 
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["latin"] 
});

const spaceGrotesk = Space_Grotesk({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-space-grotesk"
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["300", "400", "500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-jetbrains-mono"
});

const notoSerifBengali = Noto_Serif_Bengali({
  weight: ["400", "500", "600", "700"],
  subsets: ["bengali"],
  variable: "--font-noto-serif-bengali",
  display: "swap"
});

export const metadata = {
  title: "Byzid Apparels (Pvt) Ltd",
  description: "Dashboard for Factory Operations",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BAPL Dashboard"
  },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png'
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="winter" data-mode="dark" data-bg-effect="snowfall" data-snow="on" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var migrated = localStorage.getItem('app-winter-dark-default-v1');
                  localStorage.removeItem('app-bw-starlight-dark-v1');
                  var m = localStorage.getItem('app-mode');
                  var t = localStorage.getItem('app-visual-theme');
                  if (t === 'ocean-dark') {
                    t = 'bw';
                    localStorage.setItem('app-visual-theme', 'bw');
                  } else if (t === 'abstract') {
                    t = 'winter';
                    localStorage.setItem('app-visual-theme', 'winter');
                  }
                  var b = localStorage.getItem('app-bg-effect');
                  localStorage.removeItem('app-winter-snow');
                  if (!migrated) {
                    localStorage.setItem('app-winter-dark-default-v1', 'true');
                    localStorage.setItem('app-visual-theme', 'winter');
                    localStorage.setItem('app-mode', 'dark');
                    localStorage.setItem('theme', 'dark');
                    localStorage.setItem('app-bg-effect', 'snowfall');
                    m = 'dark';
                    t = 'winter';
                    b = 'snowfall';
                  }
                  if (m) {
                    document.documentElement.setAttribute('data-mode', m);
                    if (m === 'light') {
                      document.documentElement.classList.add('light-mode');
                    } else {
                      document.documentElement.classList.remove('light-mode');
                    }
                  } else {
                    document.documentElement.setAttribute('data-mode', 'dark');
                    document.documentElement.classList.remove('light-mode');
                  }
                  if (t) {
                    document.documentElement.setAttribute('data-theme', t);
                  } else {
                    t = 'winter';
                    document.documentElement.setAttribute('data-theme', 'winter');
                  }
                  document.documentElement.setAttribute('data-snow', t === 'winter' ? 'on' : 'off');
                  if (t === 'winter' && (!b || b === 'solid' || b === 'starlight' || b === 'ember-tide-aurora')) {
                    b = 'snowfall';
                    localStorage.setItem('app-bg-effect', 'snowfall');
                  }
                  if (b && b !== 'ember-tide-aurora') {
                    document.documentElement.setAttribute('data-bg-effect', b);
                  } else {
                    document.documentElement.setAttribute('data-bg-effect', t === 'winter' ? 'snowfall' : 'starlight');
                  }
                  var z = localStorage.getItem('app_screen_zoom');
                  if (z) {
                    var zn = parseInt(z, 10);
                    if (!isNaN(zn) && zn >= 70 && zn <= 130) {
                      document.documentElement.style.zoom = zn + '%';
                      document.documentElement.style.setProperty('--app-screen-zoom', zn + '%');
                      document.documentElement.style.setProperty('--app-zoom-factor', String(zn / 100));
                    }
                  } else {
                    document.documentElement.style.setProperty('--app-zoom-factor', '1');
                  }
                  localStorage.removeItem('bapl_lang');
                  document.documentElement.setAttribute('lang', 'en');
                  document.documentElement.removeAttribute('data-lang');
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className={`${inter.className} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${notoSerifBengali.variable} bg-[var(--color-bg-main)] text-[var(--color-text-main)]`}>
        <ThemeProvider>
          <BackgroundCanvas />
          <ForegroundSnow />
          <MonthProvider>
            <DensityProvider>
              <ZoomProvider>
                <ClientAutoRefresh />
                <PushNotificationManager />
                <PwaManager>
                  <AppWelcomeSplash />
                  <IdleProvider>
                    <DashboardLayout>
                      {children}
                    </DashboardLayout>
                  </IdleProvider>
                </PwaManager>
              </ZoomProvider>
            </DensityProvider>
          </MonthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
