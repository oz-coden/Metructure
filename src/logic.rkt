#lang typed/racket

;; main.rktからこのファイル内の変数や関数を使えるようにする
(provide (all-defined-out))

;; 建物の種類
(define-type BuildingType 
  (U 'Residential 'Commercial 'Industrial 'Office 'Park 'Road 'Subway 'None))

;; 座標 (X . Y)
(define-type Position (Pairof Integer Integer))

;; グリッド
(define-type Grid (HashTable Position BuildingType))

;; ゲーム全体の状態（#:transparent をつけることで他ファイルから参照可能に）
(struct world 
  ([grid : Grid] 
   [score : Integer] 
   [selected : BuildingType]) 
  #:transparent)

;; 初期状態
(: initial-world world)
(define initial-world (world (hash) 0 'Residential))

;; 周囲8マスの座標を取得
(: get-neighbors (-> Position (Listof Position)))
(define (get-neighbors pos)
  (define x (car pos))
  (define y (cdr pos))
  (list (cons (- x 1) (- y 1)) (cons x (- y 1)) (cons (+ x 1) (- y 1))
        (cons (- x 1) y)                        (cons (+ x 1) y)
        (cons (- x 1) (+ y 1)) (cons x (+ y 1)) (cons (+ x 1) (+ y 1))))

;; コンボ計算
(: calculate-cell-score (-> Grid Position BuildingType Integer))
(define (calculate-cell-score grid pos type)
  (define neighbors (get-neighbors pos))
  (: count-type (-> BuildingType Integer))
  (define (count-type target-type)
    (length (filter (lambda ([p : Position]) 
                      (eq? target-type (hash-ref grid p (lambda () 'None)))) 
                    neighbors)))
  
  (match type
    ['Residential (+ (* 10 (count-type 'Residential))
                     (* 20 (count-type 'Park))
                     (* -15 (count-type 'Industrial)))]
    ['Commercial  (+ (* 10 (count-type 'Residential))
                     (* 15 (count-type 'Road)))]
    ['Industrial  (+ (* 10 (count-type 'Industrial))
                     (* 10 (count-type 'Road)))]
    ['Office      (+ (* 20 (count-type 'Subway))
                     (* 10 (count-type 'Commercial)))]
    ['Park        (+ (* 10 (count-type 'Residential))
                     (* 10 (count-type 'Office)))]
    [_ 0]))

(: calculate-total-score (-> Grid Integer))
(define (calculate-total-score grid)
  (foldl (lambda ([kv : (Pairof Position BuildingType)] [acc : Integer])
           (+ acc (calculate-cell-score grid (car kv) (cdr kv))))
         0
         (hash->list grid)))

;; 状態更新関数 (main.rkt のイベントから呼ばれる)
(: place-building (-> world Integer Integer world))
(define (place-building w x y)
  (let* ([new-grid (hash-set (world-grid w) (cons x y) (world-selected w))]
         [new-score (calculate-total-score new-grid)])
    (world new-grid new-score (world-selected w))))

(: change-selection (-> world BuildingType world))
(define (change-selection w type)
  (world (world-grid w) (world-score w) type))