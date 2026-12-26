export const createUniwindMock = () => ({
  withUniwind: <TComponent>(Component: TComponent): TComponent => Component,
});
