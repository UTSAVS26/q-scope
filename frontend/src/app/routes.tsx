import { createBrowserRouter, Navigate } from "react-router";
import { AppShell } from "../components/AppShell";
import { LoginPage } from "../features/auth/LoginPage";
import { RequireAuth } from "../features/auth/RequireAuth";
import { DatasetDetailPage } from "../features/datasets/DatasetDetailPage";
import { DatasetsPage } from "../features/datasets/DatasetsPage";
import { NewDatasetPage } from "../features/datasets/NewDatasetPage";

export const routes = [
  { path: "/login", element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: "/", element: <Navigate to="/datasets" replace /> },
          { path: "/datasets", element: <DatasetsPage /> },
          { path: "/datasets/new", element: <NewDatasetPage /> },
          { path: "/datasets/:datasetId", element: <DatasetDetailPage /> },
          {
            // Loaded on demand, so the graph library is only downloaded on the graph screens.
            path: "/graphs/:graphId",
            lazy: async () => ({
              Component: (await import("../features/graph/GraphLayout"))
                .GraphLayout,
            }),
            children: [
              { index: true, element: <Navigate to="explore" replace /> },
              {
                path: "explore",
                lazy: async () => ({
                  Component: (await import("../features/graph/ExplorePage"))
                    .ExplorePage,
                }),
              },
              {
                path: "timeline",
                lazy: async () => ({
                  Component: (await import("../features/graph/TimelinePage"))
                    .TimelinePage,
                }),
              },
              {
                path: "paths",
                lazy: async () => ({
                  Component: (await import("../features/graph/PathsPage"))
                    .PathsPage,
                }),
              },
            ],
          },
          { path: "*", element: <Navigate to="/datasets" replace /> },
        ],
      },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
