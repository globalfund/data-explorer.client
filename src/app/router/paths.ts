export interface RouteConfig {
  path: string;
  importFrom?: string;
  redirectTo?: string;
  componentName?: string;
  children?: RouteConfig[];
}

// types.ts
export type RouteComponentName =
  | "Home"
  | "Geography"
  | "Grants"
  | "PreGrant"
  | "Grant"
  | "Location"
  | "ResourceMobilizationPage"
  | "AccessToFundingPage"
  | "GrantImplementationPage"
  | "AnnualResultsPage"
  | "GlossaryPage"
  | "OpexPage"
  | "ChangelogPage"
  | "SignIn"
  | "SignUp"
  | "AuthCallback";

export const ROUTE_CONFIGS: RouteConfig[] = [
  { path: "/", componentName: "Home", importFrom: "app/pages/home" },
  {
    path: "/geography",
    componentName: "Geography",
    importFrom: "app/pages/geography",
  },
  { path: "/grants", componentName: "Grants", importFrom: "app/pages/grants" },
  {
    path: "/grant/:id",
    componentName: "PreGrant",
    importFrom: "app/pages/grant",
  },
  {
    path: "/grant/:id/:ip",
    redirectTo: "/grant/:id/:ip/overview",
  },
  {
    path: "/grant/:id/:ip/:tab",
    componentName: "Grant",
    importFrom: "app/pages/grant",
  },
  {
    path: "/location/:id",
    redirectTo: "/location/:id/overview",
  },
  {
    path: "/location/:id/:tab",
    componentName: "Location",
    importFrom: "app/pages/location",
  },
  {
    path: "/resource-mobilization",
    componentName: "ResourceMobilizationPage",
    importFrom: "app/pages/datasets/resource-mobilization",
  },
  {
    path: "/access-to-funding",
    componentName: "AccessToFundingPage",
    importFrom: "app/pages/datasets/access-to-funding",
  },
  {
    path: "/financial-insights",
    componentName: "GrantImplementationPage",
    importFrom: "app/pages/datasets/grant-implementation",
  },
  {
    path: "/annual-results",
    componentName: "AnnualResultsPage",
    importFrom: "app/pages/datasets/annual-results",
  },
  {
    path: "/opex",
    componentName: "OpexPage",
    importFrom: "app/pages/datasets/opex",
  },
  {
    path: "/report-builder",
    componentName: "ReportBuilder",
    importFrom: "app/pages/report-builder/main",
  },
  {
    path: "/report-builder/reports/:id/edit",
    componentName: "ReportBuilderPage",
    importFrom: "app/pages/report-builder/builder",
  },
  {
    path: "/report-builder/reports/:id",
    componentName: "ReportBuilderPreviewPage",
    importFrom: "app/pages/report-builder/preview",
  },
  {
    path: "/report-builder/reports/:id/export",
    componentName: "ReportBuilderExportViewPage",
    importFrom: "app/pages/report-builder/export-view",
  },
  {
    path: "/report-builder/assets/:id",
    componentName: "ReportBuilderAssetPreviewPage",
    importFrom: "app/pages/report-builder/asset-preview",
  },
  {
    path: "/report-builder/assets/:id/export",
    componentName: "ReportBuilderAssetExportViewPage",
    importFrom: "app/pages/report-builder/asset-export-view",
  },
  {
    path: "/glossary",
    componentName: "GlossaryPage",
    importFrom: "app/pages/glossary",
  },
  {
    path: "/changelog",
    componentName: "ChangelogPage",
    importFrom: "app/pages/changelog",
  },
  {
    path: "/callback",
    componentName: "AuthCallback",
    importFrom: "app/pages/auth-callback",
  },
  {
    path: "/test/:id/:ip",
    componentName: "Debug",
    importFrom: "app/pages/debug",
  },
  {
    path: "/sign-in",
    componentName: "SignIn",
    importFrom: "app/pages/sign-in",
  },
  {
    path: "/sign-up",
    componentName: "SignUp",
    importFrom: "app/pages/sign-up",
  },
];
