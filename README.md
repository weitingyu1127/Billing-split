# Split Billing

Split Billing is a React web app that splits a restaurant check by item, including sales tax and tip. It shows what each person owes and creates a summary you can copy into a group chat.

[Open Split Billing](https://split-billing.weitingyu1127.workers.dev)

## Why I built it

When I go out to eat with friends in the U.S., we sometimes get one check for the whole table. Some dishes are shared, others belong to one person, and sales tax and tip apply to the bill. An even split can feel unfair when people ordered different amounts, but calculating everyone's share by hand takes time and can leave the total off by a cent.

I built Split Billing so the person handling the check can enter it once, see an itemized breakdown for everyone, and share the result with the group.

## How it works

1. **Add the people at the table.** Enter a name for each person.
2. **Enter the items and their pre-tax prices.** Select one person for an individual order or multiple people for a shared dish. Shared items are divided among the selected people.
3. **Enter sales tax and tip.** For each, choose a dollar amount, a percentage of the pre-tax subtotal, or None. The app divides tax and tip in proportion to each person's share of the food cost.
4. **Review and share.** See each person's items, tax, tip, and total. Add optional payment details, such as a Zelle phone number or Venmo username, and copy the result to your group chat.

The app calculates in whole cents and distributes rounding differences so the individual amounts add up to the check total.

## Use it on an iPhone

Open the app in Safari and choose **Share → Add to Home Screen**. Open it from the Home Screen while online at least once so it can cache the app files. You can then open it and calculate a split without an internet connection.

## Run locally

From the repository root:

```bash
cd split-bill
npm install
npm run dev
```

Split Billing uses React and Vite and is deployed on Cloudflare Workers.
