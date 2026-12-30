# Safety stock and reorder points
Summary notes. Sources:
- D. Bricker, University of Iowa: https://user.engineering.uiowa.edu/~dbricker/Lecture_Slides/Reorder_Point.pdf
- NC State SCRC: https://scm.ncsu.edu/scm-articles/article/safety-stock-analysis-inventory-management-models-a-tutorial

Lead time is the wait between placing an order and receiving it. Lead-time demand is what customers buy during that wait.

Safety stock is extra inventory held above expected lead-time demand, to protect against uncertain demand or delivery time.

Reorder point = expected lead-time demand + safety stock. When the inventory position (stock on hand plus stock on order, minus backorders) falls to this level, place an order.

Safety stock = z x standard deviation of lead-time demand. A higher z lowers the chance of a stockout but means holding more stock. Typical z values: about 1.28 for a 90% cycle service level, 1.65 for 95%, and 2.33 for 99%.
