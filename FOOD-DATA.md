# Offline food index

The food picker uses **7,793** entries from [USDA FoodData Central, SR Legacy, April 2018](https://fdc.nal.usda.gov/download-datasets/). The [USDA data documentation](https://fdc.nal.usda.gov/data-documentation/) describes this historical dataset. The app serves the index from the same origin. Search terms and meal selections never go to USDA.

Values are estimates per 100 g of edible food. Match the preparation method and check the package label for your specific food. A dish or a product reformulation can differ from the database.

## Reproduce the file

Download the [SR Legacy CSV ZIP](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip). With Python 3, run the following from the repository root.

```sh
python scripts/food-index.py FoodData_Central_sr_legacy_food_csv_2018-04.zip
```

The script verifies the archive digest and joins food descriptions to nutrient amounts by FDC ID. Each row in `public/foods.json` contains the description, kcal (1008), protein in grams (1003), carbohydrate in grams (1005), and total fat in grams (1004). The picker uses only complete, nonnegative rows. No local Python installation is needed to run Setwise.

Data credit goes to the U.S. Department of Agriculture, Agricultural Research Service, FoodData Central. The [FoodData Central data policy](https://fdc.nal.usda.gov/api-guide/) makes these data available under CC0.
