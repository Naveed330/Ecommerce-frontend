import Link from "next/link";
import { FiChevronRight } from "react-icons/fi";
import { useLocale } from "../../locale/LocaleContext";
import "./CatalogDetail.css";

interface CatalogHeaderProps {
  title: string;
  description?: string;
  loading: boolean;
  icon: React.ReactNode;
}

export default function CatalogHeader({ title, description, loading, icon }: CatalogHeaderProps) {
  const { t } = useLocale();
  return (
    <>
      <div className="catalog-detail-path">
        <Link href="/">{t("common.home")}</Link>
        <FiChevronRight aria-hidden="true" />
        <Link href="/store/category">{t("category.allProducts")}</Link>
        <FiChevronRight aria-hidden="true" />
        <span aria-current="page">{title}</span>
      </div>
      <header className="catalog-detail-banner" aria-busy={loading}>
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {icon}
      </header>
    </>
  );
}
