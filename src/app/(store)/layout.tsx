import { Footer } from "@/components/store/footer";
import { Header } from "@/components/store/header";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="store flex grow flex-col">
      <Header />
      <main id="main" className="grow">{children}</main>
      <Footer />
    </div>
  );
}
