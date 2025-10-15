
import { useState, useEffect } from 'react'
import { ethers } from "ethers"
import { Row, Col, Card, Button } from 'react-bootstrap'

const Home = ({ marketplace, nft, account }) => {
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState([])
  const loadMarketplaceItems = async () => {
    try {
      console.log('Loading marketplace items...');
      // Load all unsold items
      const itemCount = await marketplace.itemCount()
      console.log('Item count:', itemCount.toString());
      let items = []
      for (let i = 1; i <= itemCount; i++) {
        const item = await marketplace.items(i)
        console.log(`Item ${i}:`, item);
        if (!item.sold) {
          try {
            // get uri url from nft contract
            const uri = await nft.tokenURI(item.tokenId)
            console.log(`Token ${item.tokenId} URI:`, uri);
            
            // Try to fetch metadata, but provide fallback if it fails
            let metadata;
            try {
              const response = await fetch(uri)
              metadata = await response.json()
              console.log(`Token ${item.tokenId} metadata:`, metadata);
            } catch (fetchError) {
              console.log(`Failed to fetch metadata for token ${item.tokenId}, using fallback:`, fetchError);
              // Use fallback metadata
              metadata = {
                name: `NFT #${item.tokenId}`,
                description: "A unique NFT from the marketplace",
                image: "https://via.placeholder.com/300x300/007bff/ffffff?text=NFT"
              };
            }
            
            // get total price of item (item price + fee)
            const totalPrice = await marketplace.getTotalPrice(item.itemId)
            // Add item to items array
            items.push({
              totalPrice,
              itemId: item.itemId,
              seller: item.seller,
              name: metadata.name,
              description: metadata.description,
              image: metadata.image
            })
          } catch (error) {
            console.log(`Error loading token ${item.tokenId}:`, error);
            // Skip this item if there's an error
          }
        }
      }
      console.log('Items loaded:', items.length);
      setItems(items)
    } catch (error) {
      console.error('Error loading marketplace items:', error);
    } finally {
      setLoading(false)
    }
  }

  const buyMarketItem = async (item) => {
    await (await marketplace.purchaseItem(item.itemId, { value: item.totalPrice })).wait()
    loadMarketplaceItems()
  }

  useEffect(() => {
    if (marketplace && nft && account) {
      console.log('All contracts and account loaded, starting to load items...');
      loadMarketplaceItems();
    } else {
      console.log('Waiting for contracts and account:', { 
        marketplace: !!marketplace, 
        nft: !!nft, 
        account: !!account 
      });
    }
  }, [marketplace, nft, account])
  if (loading) return (
    <main style={{ padding: "1rem 0" }}>
      <h2>Loading...</h2>
    </main>
  )
  return (
    <div className="flex justify-center">
      {items.length > 0 ?
        <div className="px-5 container">
          <Row xs={1} md={2} lg={4} className="g-4 py-5">
            {items.map((item, idx) => (
              <Col key={idx} className="overflow-hidden">
                <Card>
                  <Card.Img variant="top" src={item.image} />
                  <Card.Body color="secondary">
                    <Card.Title>{item.name}</Card.Title>
                    <Card.Text>
                      {item.description}
                    </Card.Text>
                  </Card.Body>
                  <Card.Footer>
                    <div className='d-grid'>
                      <Button onClick={() => buyMarketItem(item)} variant="primary" size="lg">
                        Buy for {ethers.utils.formatEther(item.totalPrice)} ETH
                      </Button>
                    </div>
                  </Card.Footer>
                </Card>
              </Col>
            ))}
          </Row>
        </div>
        : (
          <main style={{ padding: "1rem 0" }}>
            <h2>No listed assets</h2>
          </main>
        )}
    </div>
  );
}
export default Home
