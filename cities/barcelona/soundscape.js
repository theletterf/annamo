/* Bed levels by district: street traffic, voices from terraces and nature.
   The aircraft corridors are representative paths over the region, in survey metres. */
export const SOUNDSCAPE = {
  districts: {
    'Gòtic and Raval': [.69, 1.28, .76],
    Barceloneta: [.66, 1.18, 1.22],
    Eixample: [1.32, .91, .75],
    Gràcia: [.78, 1.32, .89],
    Guinardó: [.60, .65, 1.29],
    Poblenou: [.77, .97, 1.13],
    'Sant Antoni': [1.01, 1.28, .79],
    Gorg: [.91, .80, 1.05],
    Vallvidrera: [.27, .38, 1.47],
    Pedralbes: [.54, .52, 1.30],
    'Zona Franca': [1.24, .45, .70],
    'Sant Andreu': [.83, .91, 1.0],
  },
  aircraft: [
    [[-6600, 3600, 440], [1300, 540, 920]],
    [[-2500, 3800, 620], [5500, -1840, 1170]],
  ],
};
